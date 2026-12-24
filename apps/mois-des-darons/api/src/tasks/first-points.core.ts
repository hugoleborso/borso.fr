import type { Vote } from '@domain/competition.types';
import type { StoredTask, StoredVote } from './task-view.core';

// @FollowsBlueprint core-decision
export function selectFirstPointsAt(
  { firstPointsAt }: Pick<StoredTask, 'firstPointsAt'>,
  votes: readonly Pick<StoredVote, 'kind' | 'castAt'>[],
): Date | null {
  if (firstPointsAt !== null) return firstPointsAt;
  const pointsCastAt = votes.flatMap(({ kind, castAt }) =>
    kind === 'points' ? [castAt.getTime()] : [],
  );
  return pointsCastAt.length === 0 ? null : new Date(Math.min(...pointsCastAt));
}

export function decideFirstPointsAt(
  knownFirstPointsAt: Date | null,
  kind: Vote['kind'],
  now: Date,
): Date | null {
  if (knownFirstPointsAt !== null) return knownFirstPointsAt;
  return kind === 'points' ? now : null;
}
