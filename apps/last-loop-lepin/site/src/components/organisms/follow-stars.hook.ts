import { useState } from 'react';
import { useRunnersBeingFollowed, useToggleFollow } from '../../lib/queries/follows.queries';

const NO_RUNNERS: readonly string[] = [];

export interface FollowStars {
  readonly runnersBeingSaved: ReadonlySet<string | undefined>;
  readonly runnersNotSaved: readonly string[];
  readonly clearFailure: () => void;
  readonly toggle: (runnerSlug: string, isFollowing: boolean) => void;
}

// @FollowsBlueprint hook-stateful-helper
export function useFollowStars(editionSlug: string): FollowStars {
  const toggleFollow = useToggleFollow(editionSlug);
  const runnersBeingSaved = useRunnersBeingFollowed(editionSlug);
  const [runnersNotSaved, setRunnersNotSaved] = useState(NO_RUNNERS);

  function clearFailure(): void {
    setRunnersNotSaved(NO_RUNNERS);
  }

  function toggle(runnerSlug: string, isFollowing: boolean): void {
    clearFailure();
    toggleFollow.mutateAsync({ runnerSlug, isFollowing }).catch(() => {
      setRunnersNotSaved((others) => [...others, runnerSlug]);
    });
  }

  return { runnersBeingSaved, runnersNotSaved, clearFailure, toggle };
}
