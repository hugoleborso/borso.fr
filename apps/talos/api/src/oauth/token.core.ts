import { z } from 'zod';
import {
  MILLISECONDS_PER_DAY,
  MILLISECONDS_PER_SECOND,
  MINUTES_PER_HOUR,
  REFRESH_TOKEN_GRANT,
  SECONDS_PER_MINUTE,
  selectProtectedResourceMetadataUrl,
} from './oauth.core';

const REFRESH_TOKEN_LIFETIME_DAYS = 90;
const LAST_USE_WRITE_INTERVAL_MINUTES = 5;
const INVALID_GRANT = 'invalid_grant';
const BAD_REQUEST_STATUS = 400;

export const ACCESS_TOKEN_LIFETIME_SECONDS = MINUTES_PER_HOUR * SECONDS_PER_MINUTE;
export const REFRESH_TOKEN_LIFETIME_SECONDS =
  (REFRESH_TOKEN_LIFETIME_DAYS * MILLISECONDS_PER_DAY) / MILLISECONDS_PER_SECOND;
export const LAST_USE_WRITE_INTERVAL_MS =
  LAST_USE_WRITE_INTERVAL_MINUTES * SECONDS_PER_MINUTE * MILLISECONDS_PER_SECOND;

// @FollowsBlueprint core-decision
export function buildBearerChallenge(issuer: string): string {
  return `Bearer resource_metadata="${selectProtectedResourceMetadataUrl(issuer)}"`;
}

export function isLastUseStale(lastUsedAt: Date | null, now: Date): boolean {
  if (lastUsedAt === null) return true;
  return now.getTime() - lastUsedAt.getTime() >= LAST_USE_WRITE_INTERVAL_MS;
}

export interface PresentedRefresh {
  readonly refreshToken: string;
  readonly clientId: string;
}

export function readPresentedRefresh(form: URLSearchParams): PresentedRefresh | null {
  const refreshToken = form.get('refresh_token');
  const clientId = form.get('client_id');
  if (form.get('grant_type') !== REFRESH_TOKEN_GRANT) return null;
  if (refreshToken === null || clientId === null) return null;
  return { refreshToken, clientId };
}

export interface TokenRefusal {
  readonly status: number;
  readonly body: unknown;
}

const invalidGrantSchema = z.object({ error: z.literal(INVALID_GRANT) });

export function isGrantRefusal(refusal: TokenRefusal): boolean {
  return (
    refusal.status === BAD_REQUEST_STATUS && invalidGrantSchema.safeParse(refusal.body).success
  );
}

export interface StoredRefreshToken {
  readonly clientId: string;
  readonly rotatedAt: Date | null;
}

function isRotatedFor(stored: StoredRefreshToken | null, presented: PresentedRefresh): boolean {
  return stored !== null && stored.clientId === presented.clientId && stored.rotatedAt !== null;
}

export function isReplayedRefresh(
  presented: PresentedRefresh,
  before: StoredRefreshToken | null,
  after: StoredRefreshToken | null,
): boolean {
  return isRotatedFor(before, presented) || isRotatedFor(after, presented);
}

const UNKNOWN_TOKEN_DESCRIPTION = 'token not found';

const unknownTokenRefusalSchema = z.object({
  error_description: z.literal(UNKNOWN_TOKEN_DESCRIPTION),
});

export function isUnknownTokenRevocation(refusal: TokenRefusal): boolean {
  return (
    refusal.status === BAD_REQUEST_STATUS &&
    unknownTokenRefusalSchema.safeParse(refusal.body).success
  );
}
