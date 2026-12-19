import { createHash } from 'node:crypto';
import {
  MILLISECONDS_PER_SECOND,
  SECONDS_PER_MINUTE,
  selectProtectedResourceMetadataUrl,
} from './oauth.core';

const LAST_USE_WRITE_INTERVAL_MINUTES = 5;
const BEARER_PREFIX = 'bearer ';

export const LAST_USE_WRITE_INTERVAL_MS =
  LAST_USE_WRITE_INTERVAL_MINUTES * SECONDS_PER_MINUTE * MILLISECONDS_PER_SECOND;

// @FollowsBlueprint core-decision
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function readBearerToken(authorization: string | undefined): string | null {
  if (authorization === undefined) return null;
  if (!authorization.toLowerCase().startsWith(BEARER_PREFIX)) return null;
  const token = authorization.slice(BEARER_PREFIX.length).trim();
  return token.length === 0 ? null : token;
}

export function buildBearerChallenge(issuer: string): string {
  return `Bearer resource_metadata="${selectProtectedResourceMetadataUrl(issuer)}"`;
}

export function isLastUseStale(lastUsedAt: Date | null, now: Date): boolean {
  if (lastUsedAt === null) return true;
  return now.getTime() - lastUsedAt.getTime() >= LAST_USE_WRITE_INTERVAL_MS;
}
