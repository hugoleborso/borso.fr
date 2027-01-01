const CACHE_MILLISECONDS = 60_000;

export interface CachedPseudo {
  readonly pseudo: string;
  readonly readAt: number;
}

// @FollowsBlueprint core-decision
export function selectFreshPseudo(cached: CachedPseudo | undefined, now: number): string | null {
  if (cached === undefined || now - cached.readAt >= CACHE_MILLISECONDS) return null;
  return cached.pseudo;
}
