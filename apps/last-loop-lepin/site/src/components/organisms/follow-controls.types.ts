import type { FollowableRunner } from './follow-stars.hook';

export interface FollowControls {
  readonly followedSlugs: ReadonlySet<string>;
  readonly runnersBeingSaved: ReadonlySet<string | undefined>;
  readonly onToggle: (runner: FollowableRunner, isFollowing: boolean) => void;
}
