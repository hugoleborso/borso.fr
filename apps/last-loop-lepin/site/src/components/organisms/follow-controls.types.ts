import type { FollowableRunner } from './follow-stars.hook';

export interface FollowControls {
  readonly followedSlugs: ReadonlySet<string>;
  readonly isBeingSaved: (runnerSlug: string) => boolean;
  readonly onToggle: (runner: FollowableRunner, isFollowing: boolean) => void;
}
