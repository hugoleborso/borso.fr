import { selectProtectedResourceMetadataUrl } from './oauth.core';

const BEARER_PREFIX = 'bearer ';

// @FollowsBlueprint core-decision
export function readBearerToken(authorization: string | undefined): string | null {
  if (authorization === undefined) return null;
  if (!authorization.toLowerCase().startsWith(BEARER_PREFIX)) return null;
  const token = authorization.slice(BEARER_PREFIX.length).trim();
  return token.length === 0 ? null : token;
}

export function buildBearerChallenge(issuer: string): string {
  return `Bearer resource_metadata="${selectProtectedResourceMetadataUrl(issuer)}"`;
}
