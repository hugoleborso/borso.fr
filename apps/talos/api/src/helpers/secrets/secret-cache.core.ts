const CACHE_LIFETIME_MINUTES = 5;
const CACHE_LIFETIME_MILLISECONDS = CACHE_LIFETIME_MINUTES * 60 * 1000;

export interface CachedSecret {
  readonly value: string;
  readonly readAt: number;
}

// @FollowsBlueprint core-decision
export function selectFreshSecret(
  cached: CachedSecret | undefined,
  now: number,
): string | undefined {
  if (cached === undefined || now - cached.readAt >= CACHE_LIFETIME_MILLISECONDS) return undefined;
  return cached.value;
}
