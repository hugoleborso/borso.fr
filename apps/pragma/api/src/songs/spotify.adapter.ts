/**
 * @DependsOnExternal spotify
 * @DependsOnExternal aws-ssm
 */

import { selectResolvableIsrc } from '@domain/isrc.core';
import { describeThrownValue, listKnownTexts } from '@borso/shared/observability/thrown-value';
import {
  addWideEventFields,
  measureOutboundCall,
} from '../helpers/observability/wide-event.adapter';
import { readSecureParameter } from '../helpers/secrets/parameter-store.client';
import { readSpotifyAccountsOrigin, readSpotifyApiOrigin } from '../spotify/spotify.environment';
import {
  basicAuthorization,
  buildIsrcSearchUrl,
  isTokenUsable,
  nonBlank,
  readCredentials,
  readSpotifyLookup,
  readSpotifyToken,
  type SpotifyCredentials,
  type SpotifyLookup,
  type SpotifyToken,
} from './spotify.core';

const TOKEN_PATH = '/api/token';
const SEARCH_PATH = '/v1/search';
const CREDENTIALS_PARAMETER_VARIABLE = 'SPOTIFY_CREDENTIALS_PARAMETER';
const CREDENTIALS_INLINE_VARIABLE = 'SPOTIFY_CREDENTIALS';
const SEARCH_LIMIT = 1;

export type ExternalFetcher = (url: string, init: RequestInit) => Promise<Response>;
export type ParameterReader = (parameterName: string) => Promise<string | undefined>;

export interface SpotifyState {
  token: SpotifyToken | null;
  credentials: SpotifyCredentials | null;
  pendingToken?: Promise<SpotifyToken | null> | null;
}

const spotifyState: SpotifyState = { token: null, credentials: null };

function readEnv(name: string): string | undefined {
  return nonBlank(process.env[name]);
}

export interface SpotifyLookupOptions {
  readonly fetcher?: ExternalFetcher;
  readonly now?: () => number;
  readonly state?: SpotifyState;
  readonly readParameter?: ParameterReader;
  readonly signal?: AbortSignal;
}

function recordSpotifyFailure(error: unknown): void {
  const failure = describeThrownValue(error);
  addWideEventFields({
    'spotify.failure': [failure.type],
    'spotify.failure_code': listKnownTexts(failure.code),
    'spotify.failure_stack': listKnownTexts(failure.stack),
  });
}

async function fetchCredentials(
  readParameter: ParameterReader,
): Promise<SpotifyCredentials | null> {
  const inline = readCredentials(readEnv(CREDENTIALS_INLINE_VARIABLE));
  if (inline !== null) return inline;
  const parameterName = readEnv(CREDENTIALS_PARAMETER_VARIABLE);
  if (parameterName === undefined) return null;
  return readCredentials(await readParameter(parameterName));
}

// @FollowsBlueprint adapter-external-service
export async function readSpotifyCredentials(
  options: SpotifyLookupOptions = {},
): Promise<SpotifyCredentials | null> {
  const state = options.state ?? spotifyState;
  try {
    state.credentials ??= await fetchCredentials(options.readParameter ?? readSecureParameter);
    return state.credentials;
  } catch (error) {
    recordSpotifyFailure(error);
    return null;
  }
}

async function mintToken(
  options: SpotifyLookupOptions,
  nowMillis: number,
): Promise<SpotifyToken | null> {
  const credentials = await readSpotifyCredentials(options);
  if (credentials === null) return null;
  const fetcher = options.fetcher ?? fetch;
  const response = await measureOutboundCall(
    'spotify',
    async () =>
      await fetcher(`${readSpotifyAccountsOrigin()}${TOKEN_PATH}`, {
        method: 'POST',
        headers: {
          Authorization: basicAuthorization(credentials),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
        signal: options.signal ?? null,
      }),
  );
  addWideEventFields({ 'spotify.token_status_code': response.status });
  if (!response.ok) return null;
  const body: unknown = await response.json();
  return readSpotifyToken(body, nowMillis);
}

async function readUsableToken(options: SpotifyLookupOptions): Promise<SpotifyToken | null> {
  const state = options.state ?? spotifyState;
  const nowMillis = (options.now ?? Date.now)();
  if (isTokenUsable(state.token, nowMillis)) return state.token;
  state.pendingToken ??= mintToken(options, nowMillis).finally(() => {
    state.pendingToken = null;
  });
  state.token = await state.pendingToken;
  return state.token;
}

/**
 * @Blueprint adapter-credentialed-lookup
 * @BlueprintName Adapter Over A Credentialed Web Service
 * @BlueprintUsage Use for the one file in a bounded context that calls a third-party service needing a secret and a minted token.
 * @BlueprintDescription Reads the credential once into module state so a warm instance never asks the parameter store twice, holds the token until its own recorded expiry, shares one mint between lookups that start together, and takes the fetcher, the clock and the parameter reader as options so a test drives the whole flow without a network, a timer or an AWS call. Every failure answers the `unanswered` arm rather than throwing, because a missing Spotify link is not an error the caller who was saving a song can act on, and rather than the `absent` arm, because a call that failed says nothing about the catalogue.
 * @DependsOnExternal spotify
 */
export async function lookUpSpotifyTrack(
  isrcs: readonly string[],
  options: SpotifyLookupOptions = {},
): Promise<SpotifyLookup> {
  try {
    return await askSpotifyForTrack(isrcs, options);
  } catch (error) {
    recordSpotifyFailure(error);
    return { kind: 'unanswered' };
  }
}

async function askSpotifyForTrack(
  isrcs: readonly string[],
  options: SpotifyLookupOptions,
): Promise<SpotifyLookup> {
  const isrc = selectResolvableIsrc(isrcs);
  if (isrc === null) return { kind: 'unanswered' };
  const token = await readUsableToken(options);
  if (token === null) return { kind: 'unanswered' };
  const fetcher = options.fetcher ?? fetch;
  const response = await measureOutboundCall(
    'spotify',
    async () =>
      await fetcher(
        buildIsrcSearchUrl(`${readSpotifyApiOrigin()}${SEARCH_PATH}`, isrc, SEARCH_LIMIT),
        {
          headers: { Authorization: `Bearer ${token.accessToken}`, Accept: 'application/json' },
          signal: options.signal ?? null,
        },
      ),
  );
  addWideEventFields({ 'spotify.status_code': response.status });
  const body: unknown = response.ok ? await response.json() : null;
  return readSpotifyLookup(response.status, body);
}
