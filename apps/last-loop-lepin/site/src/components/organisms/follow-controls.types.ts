export interface FollowControls {
  readonly followedSlugs: ReadonlySet<string>;
  readonly isPending: boolean;
  readonly onToggle: (runnerSlug: string, isFollowing: boolean) => void;
}
