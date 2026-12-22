const BEARER_PREFIX = 'bearer ';

// @FollowsBlueprint core-reading-a-credential-off-a-standard-header
export function readBearerToken(headerValue: string | undefined): string | null {
  if (headerValue === undefined) return null;
  const offered = headerValue.trim();
  if (!offered.toLowerCase().startsWith(BEARER_PREFIX)) return null;
  return offered.slice(BEARER_PREFIX.length).trim();
}
