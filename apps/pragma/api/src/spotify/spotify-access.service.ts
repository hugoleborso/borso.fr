import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import type { SpotifyLookupOptions } from '../songs/spotify.adapter';
import type { SpotifyCredentials } from '../songs/spotify.core';
import { readSpotifyCredentials } from '../songs/songs.service';
import {
  findHeldAccessToken,
  holdAccessToken,
  refreshAccessToken,
  type SpotifyAccountOptions,
} from './spotify-account.adapter';
import { isConnectionExpired, selectConnectionStatus } from './spotify-connection.core';
import { readSpotifyRedirectUri } from './spotify.environment';
import {
  findConnectionSecret,
  hasMarkedRefused,
  hasRotatedRefreshToken,
  type SpotifyConnectionSecret,
} from './spotify.repository';

export type SpotifyOptions = SpotifyLookupOptions & SpotifyAccountOptions;

export interface SpotifyReach {
  readonly credentials: SpotifyCredentials;
  readonly redirectUri: string;
}

export async function findSpotifyReach(options: SpotifyOptions): Promise<SpotifyReach | null> {
  const redirectUri = readSpotifyRedirectUri();
  if (redirectUri === null) return null;
  const credentials = await readSpotifyCredentials(options);
  return credentials === null ? null : { credentials, redirectUri };
}

export type ConnectionAccess =
  | { readonly kind: 'open'; readonly accountId: string; readonly accessToken: string }
  | { readonly kind: 'spotify-not-connected' }
  | { readonly kind: 'spotify-connection-expired' }
  | { readonly kind: 'spotify-refused' };

export interface ConnectionAccessParams {
  readonly now: Date;
  readonly options?: SpotifyOptions;
}

type RefreshOutcome = ConnectionAccess | { readonly kind: 'connection-replaced' };

async function keepRotatedToken(
  connection: SpotifyConnectionSecret,
  refreshToken: string,
): Promise<SpotifyConnectionSecret | null> {
  if (refreshToken === connection.refreshToken) return connection;
  const isRotated = await hasRotatedRefreshToken(connection.refreshToken, refreshToken);
  return isRotated ? { ...connection, refreshToken } : await findConnectionSecret();
}

async function settleInvalidGrant(
  connection: SpotifyConnectionSecret,
  now: Date,
): Promise<RefreshOutcome> {
  const isMarked = await hasMarkedRefused(connection.refreshToken, now);
  return { kind: isMarked ? 'spotify-connection-expired' : 'connection-replaced' };
}

async function refreshConnection(
  connection: SpotifyConnectionSecret,
  credentials: SpotifyCredentials,
  params: Required<ConnectionAccessParams>,
): Promise<RefreshOutcome> {
  const { now, options } = params;
  const { accountId } = connection;
  const answer = await refreshAccessToken(connection.refreshToken, credentials, options);
  if (answer.kind === 'refused') return { kind: 'spotify-refused' };
  if (answer.kind === 'invalid-grant') return await settleInvalidGrant(connection, now);
  const kept = await keepRotatedToken(connection, answer.refreshToken ?? connection.refreshToken);
  if (kept?.accountId !== accountId) return { kind: 'connection-replaced' };
  holdAccessToken({ refreshToken: kept.refreshToken, token: answer.token }, options);
  return { kind: 'open', accountId, accessToken: answer.token.accessToken };
}

async function tryToOpen(params: Required<ConnectionAccessParams>): Promise<RefreshOutcome> {
  const { now, options } = params;
  const reach = await findSpotifyReach(options);
  const connection = await findConnectionSecret();
  addWideEventFields({
    'spotify_connection.status': selectConnectionStatus({
      canReachSpotify: reach !== null,
      connection,
      now,
    }),
  });
  if (reach === null || connection === null) return { kind: 'spotify-not-connected' };
  if (isConnectionExpired(connection, now)) return { kind: 'spotify-connection-expired' };
  const accessToken = findHeldAccessToken(connection.refreshToken, options);
  if (accessToken !== null) return { kind: 'open', accountId: connection.accountId, accessToken };
  return await refreshConnection(connection, reach.credentials, params);
}

// @FollowsBlueprint service-orchestration
export async function openConnectionAccess(
  params: ConnectionAccessParams,
): Promise<ConnectionAccess> {
  const complete = { now: params.now, options: params.options ?? {} };
  const first = await tryToOpen(complete);
  if (first.kind !== 'connection-replaced') return first;
  const second = await tryToOpen(complete);
  if (second.kind === 'connection-replaced') return { kind: 'spotify-refused' };
  return second;
}
