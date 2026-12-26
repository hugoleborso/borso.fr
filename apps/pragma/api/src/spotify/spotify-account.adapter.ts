/**
 * @DependsOnExternal spotify
 */

import { describeThrownValue, listKnownTexts } from '@borso/shared/observability/thrown-value';
import {
  addWideEventFields,
  measureOutboundCall,
} from '../helpers/observability/wide-event.adapter';
import type { ExternalFetcher } from '../songs/spotify.adapter';
import { basicAuthorization, type SpotifyCredentials } from '../songs/spotify.core';
import {
  type HeldAccessToken,
  type ProfileAnswer,
  readProfileAnswer,
  readTokenAnswer,
  selectHeldAccessToken,
  type TokenAnswer,
  type VendorAnswer,
} from './spotify-account.core';
import { readSpotifyAccountsOrigin, readSpotifyApiOrigin } from './spotify.environment';

const CALL_TIMEOUT_MILLISECONDS = 4_000;
const TOKEN_STATUS_FIELD = 'spotify.token_status_code';
const STATUS_FIELD = 'spotify.status_code';

export interface SpotifyAccountState {
  held: HeldAccessToken | null;
}

const accountState: SpotifyAccountState = { held: null };

export interface SpotifyAccountOptions {
  readonly fetcher?: ExternalFetcher;
  readonly now?: () => number;
  readonly accountState?: SpotifyAccountState;
}

interface VendorCall {
  readonly url: string;
  readonly init: RequestInit;
  readonly statusField: string;
}

async function callSpotify(
  call: VendorCall,
  options: SpotifyAccountOptions,
): Promise<VendorAnswer | null> {
  const fetcher = options.fetcher ?? fetch;
  try {
    const response = await measureOutboundCall(
      'spotify',
      async () =>
        await fetcher(call.url, {
          ...call.init,
          signal: AbortSignal.timeout(CALL_TIMEOUT_MILLISECONDS),
        }),
    );
    addWideEventFields({ [call.statusField]: response.status });
    const body: unknown = await response.json();
    return { status: response.status, body };
  } catch (error) {
    const failure = describeThrownValue(error);
    addWideEventFields({
      'spotify.failure': [failure.type],
      'spotify.failure_code': listKnownTexts(failure.code),
      'spotify.failure_stack': listKnownTexts(failure.stack),
    });
    return null;
  }
}

async function askForTokens(
  grant: Readonly<Record<string, string>>,
  credentials: SpotifyCredentials,
  options: SpotifyAccountOptions,
): Promise<TokenAnswer> {
  const nowMillis = (options.now ?? Date.now)();
  const answer = await callSpotify(
    {
      url: `${readSpotifyAccountsOrigin()}/api/token`,
      init: {
        method: 'POST',
        headers: {
          Authorization: basicAuthorization(credentials),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams(grant).toString(),
      },
      statusField: TOKEN_STATUS_FIELD,
    },
    options,
  );
  return answer === null ? { kind: 'refused' } : readTokenAnswer(answer, nowMillis);
}

export interface AuthorizationCode {
  readonly code: string;
  readonly redirectUri: string;
}

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export async function exchangeCode(
  authorization: AuthorizationCode,
  credentials: SpotifyCredentials,
  options: SpotifyAccountOptions,
): Promise<TokenAnswer> {
  return await askForTokens(
    {
      grant_type: 'authorization_code',
      code: authorization.code,
      redirect_uri: authorization.redirectUri,
    },
    credentials,
    options,
  );
}

export async function refreshAccessToken(
  refreshToken: string,
  credentials: SpotifyCredentials,
  options: SpotifyAccountOptions,
): Promise<TokenAnswer> {
  return await askForTokens(
    { grant_type: 'refresh_token', refresh_token: refreshToken },
    credentials,
    options,
  );
}

export async function readProfile(
  accessToken: string,
  options: SpotifyAccountOptions,
): Promise<ProfileAnswer> {
  const answer = await callSpotify(
    {
      url: `${readSpotifyApiOrigin()}/v1/me`,
      init: { headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' } },
      statusField: STATUS_FIELD,
    },
    options,
  );
  return answer === null ? { kind: 'refused' } : readProfileAnswer(answer);
}

export function holdAccessToken(held: HeldAccessToken, options: SpotifyAccountOptions): void {
  const state = options.accountState ?? accountState;
  state.held = held;
}

export function findHeldAccessToken(
  storedRefreshToken: string,
  options: SpotifyAccountOptions,
): string | null {
  const { held } = options.accountState ?? accountState;
  return selectHeldAccessToken(held, storedRefreshToken, (options.now ?? Date.now)());
}
