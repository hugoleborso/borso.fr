import type { Sends } from '@borso/shared/query-cache/row-mutation';
import { useState } from 'react';
import { selectSendsOfFollows, useToggleFollow } from '../../lib/queries/follows.queries';
import type { RunnerDto } from '../../lib/race.types';
import type { AdminErrorMessage } from './admin-errors.core';
import { sendAbout } from './send-about.utils';

export type FollowableRunner = Pick<RunnerDto, 'slug' | 'displayName'>;

export interface FollowStars {
  readonly sends: Sends<{ readonly runnerSlug: string }>;
  readonly refusal: AdminErrorMessage | null;
  readonly clearRefusal: () => void;
  readonly toggle: (runner: FollowableRunner, isFollowing: boolean) => void;
}

const selectFollowReason = () => 'follow.failed' as const;

// @FollowsBlueprint hook-stateful-helper
export function useFollowStars(editionSlug: string): FollowStars {
  const toggleFollow = useToggleFollow(editionSlug);
  const [refusal, setRefusal] = useState<AdminErrorMessage | null>(null);

  function clearRefusal(): void {
    setRefusal(null);
  }

  function toggle(runner: FollowableRunner, isFollowing: boolean): void {
    sendAbout(setRefusal, {
      send: toggleFollow,
      variables: { runnerSlug: runner.slug, isFollowing },
      about: { fact: `follow:${runner.slug}`, name: runner.displayName },
      selectReason: selectFollowReason,
    });
  }

  return { sends: selectSendsOfFollows(editionSlug), refusal, clearRefusal, toggle };
}
