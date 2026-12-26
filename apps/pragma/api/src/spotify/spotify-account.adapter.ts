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
  type PlaylistCreation,
  type PlaylistEdit,
  type ProfileAnswer,
  readPlaylistCreation,
  readPlaylistEdit,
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
  readonly signal?: AbortSignal;
}

interface VendorCall {
  readonly url: string;
  readonly init: RequestInit;
  readonly statusField: string;
  readonly readBody: (response: Response) => Promise<unknown>;
}

function limitCall(signal: AbortSignal | undefined): AbortSignal {
  const callLimit = AbortSignal.timeout(CALL_TIMEOUT_MILLISECONDS);
  return signal === undefined ? callLimit : AbortSignal.any([callLimit, signal]);
}

async function readJsonBody(response: Response): Promise<unknown> {
  return await response.json();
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
          signal: limitCall(options.signal),
        }),
    );
    addWideEventFields({ [call.statusField]: response.status });
    const body = await call.readBody(response);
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
      readBody: readJsonBody,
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
      readBody: readJsonBody,
    },
    options,
  );
  return answer === null ? { kind: 'refused' } : readProfileAnswer(answer);
}

interface PlaylistWrite {
  readonly method: 'POST' | 'PUT';
  readonly path: string;
  readonly body: Readonly<Record<string, unknown>>;
  readonly accessToken: string;
}

async function writePlaylist(
  write: PlaylistWrite,
  readBody: VendorCall['readBody'],
  options: SpotifyAccountOptions,
): Promise<VendorAnswer | null> {
  return await callSpotify(
    {
      url: `${readSpotifyApiOrigin()}/v1${write.path}`,
      init: {
        method: write.method,
        headers: {
          Authorization: `Bearer ${write.accessToken}`,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(write.body),
      },
      statusField: STATUS_FIELD,
      readBody,
    },
    options,
  );
}

export async function createPlaylist(
  name: string,
  accessToken: string,
  options: SpotifyAccountOptions,
): Promise<PlaylistCreation> {
  const answer = await writePlaylist(
    { method: 'POST', path: '/me/playlists', body: { name, public: true }, accessToken },
    readJsonBody,
    options,
  );
  return answer === null ? { kind: 'refused' } : readPlaylistCreation(answer);
}

async function readTextBody(response: Response): Promise<unknown> {
  return await response.text();
}

async function editPlaylist(
  write: PlaylistWrite,
  options: SpotifyAccountOptions,
): Promise<PlaylistEdit> {
  const answer = await writePlaylist(write, readTextBody, options);
  return answer === null ? { kind: 'refused' } : readPlaylistEdit(answer.status);
}

function pathOfPlaylist(playlistId: string): string {
  return `/playlists/${encodeURIComponent(playlistId)}`;
}

export async function renamePlaylist(
  playlist: { readonly id: string; readonly name: string },
  accessToken: string,
  options: SpotifyAccountOptions,
): Promise<PlaylistEdit> {
  return await editPlaylist(
    {
      method: 'PUT',
      path: pathOfPlaylist(playlist.id),
      body: { name: playlist.name },
      accessToken,
    },
    options,
  );
}

export interface PlaylistItems {
  readonly playlistId: string;
  readonly trackUris: readonly string[];
}

export async function replacePlaylistItems(
  items: PlaylistItems,
  accessToken: string,
  options: SpotifyAccountOptions,
): Promise<PlaylistEdit> {
  const path = `${pathOfPlaylist(items.playlistId)}/items`;
  return await editPlaylist(
    { method: 'PUT', path, body: { uris: items.trackUris }, accessToken },
    options,
  );
}

export async function addPlaylistItems(
  items: PlaylistItems,
  accessToken: string,
  options: SpotifyAccountOptions,
): Promise<PlaylistEdit> {
  const path = `${pathOfPlaylist(items.playlistId)}/items`;
  return await editPlaylist(
    { method: 'POST', path, body: { uris: items.trackUris }, accessToken },
    options,
  );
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
