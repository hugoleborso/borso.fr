import { z } from 'zod';
import { isTokenUsable, readSpotifyToken, type SpotifyToken } from '../songs/spotify.core';

const HTTP_OK = 200;
const HTTP_CREATED = 201;
const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;

const refreshTokenSchema = z.object({ refresh_token: z.string().min(1) });
const refusedGrantSchema = z.object({ error: z.literal('invalid_grant') });
const profileSchema = z.object({
  account_id: z.string().min(1).nullish(),
  id: z.string().min(1).nullish(),
  display_name: z.string().min(1).nullish().catch(null),
});

const playlistSchema = z.object({ id: z.string().min(1) });

export interface VendorAnswer {
  readonly status: number;
  readonly body: unknown;
}

export type TokenAnswer =
  | { readonly kind: 'ok'; readonly token: SpotifyToken; readonly refreshToken: string | null }
  | { readonly kind: 'invalid-grant' }
  | { readonly kind: 'refused' };

/**
 * @FollowsBlueprint core-parse-untrusted
 * @DependsOnExternal spotify
 */
export function readTokenAnswer(answer: VendorAnswer, nowMillis: number): TokenAnswer {
  if (answer.status === HTTP_BAD_REQUEST && refusedGrantSchema.safeParse(answer.body).success) {
    return { kind: 'invalid-grant' };
  }
  if (answer.status !== HTTP_OK) return { kind: 'refused' };
  const token = readSpotifyToken(answer.body, nowMillis);
  if (token === null) return { kind: 'refused' };
  const rotated = refreshTokenSchema.safeParse(answer.body);
  return { kind: 'ok', token, refreshToken: rotated.success ? rotated.data.refresh_token : null };
}

export interface HeldAccessToken {
  readonly refreshToken: string;
  readonly token: SpotifyToken;
}

// @FollowsBlueprint core-decision
export function selectHeldAccessToken(
  held: HeldAccessToken | null,
  storedRefreshToken: string,
  nowMillis: number,
): string | null {
  if (held === null || held.refreshToken !== storedRefreshToken) return null;
  return isTokenUsable(held.token, nowMillis) ? held.token.accessToken : null;
}

export type ProfileAnswer =
  | { readonly kind: 'ok'; readonly accountId: string; readonly accountName: string | null }
  | { readonly kind: 'refused' };

// @FollowsBlueprint core-parse-untrusted
export function readProfileAnswer(answer: VendorAnswer): ProfileAnswer {
  if (answer.status !== HTTP_OK) return { kind: 'refused' };
  const profile = profileSchema.safeParse(answer.body);
  if (!profile.success) return { kind: 'refused' };
  const accountId = profile.data.account_id ?? profile.data.id ?? null;
  if (accountId === null) return { kind: 'refused' };
  return { kind: 'ok', accountId, accountName: profile.data.display_name ?? null };
}

function isAccepted(status: number): boolean {
  return status === HTTP_OK || status === HTTP_CREATED;
}

export type PlaylistCreation =
  | { readonly kind: 'ok'; readonly playlistId: string }
  | { readonly kind: 'refused' };

// @FollowsBlueprint core-parse-untrusted
export function readPlaylistCreation(answer: VendorAnswer): PlaylistCreation {
  const playlist = playlistSchema.safeParse(answer.body);
  if (!isAccepted(answer.status) || !playlist.success) return { kind: 'refused' };
  return { kind: 'ok', playlistId: playlist.data.id };
}

export interface PlaylistEdit {
  readonly kind: 'ok' | 'gone' | 'refused';
}

// @FollowsBlueprint core-decision
export function readPlaylistEdit(status: number): PlaylistEdit {
  if (isAccepted(status)) return { kind: 'ok' };
  return { kind: status === HTTP_NOT_FOUND ? 'gone' : 'refused' };
}
