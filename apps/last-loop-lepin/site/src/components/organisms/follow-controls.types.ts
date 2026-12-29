export interface FollowControls {
  readonly followedSlugs: ReadonlySet<string>;
  readonly runnersBeingSaved: ReadonlySet<string | undefined>;
  readonly onToggle: (runnerSlug: string, isFollowing: boolean) => void;
}
