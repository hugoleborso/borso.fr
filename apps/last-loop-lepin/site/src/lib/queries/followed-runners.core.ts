export interface FollowChange {
  readonly runnerSlug: string;
  readonly isFollowing: boolean;
}

// @FollowsBlueprint utils-pure-module
export function applyFollowChange(
  runnerSlugs: readonly string[],
  { runnerSlug, isFollowing }: FollowChange,
): string[] {
  const others = runnerSlugs.filter((slug) => slug !== runnerSlug);
  return isFollowing ? others : [...others, runnerSlug];
}
