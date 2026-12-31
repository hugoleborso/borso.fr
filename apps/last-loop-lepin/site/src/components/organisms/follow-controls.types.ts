import type { FollowableRunner, FollowStars } from './follow-stars.hook';

export interface FollowControls {
  readonly followedSlugs: ReadonlySet<string>;
  readonly sends: FollowStars['sends'];
  readonly onToggle: (runner: FollowableRunner, isFollowing: boolean) => void;
}
