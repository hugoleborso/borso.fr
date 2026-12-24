import { decideTaskStatus } from '@domain/task-status.core';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import { selectFirstPointsAt } from './first-points.core';
import { readVote, type StoredTask, type StoredVote } from './task-view.core';

// @FollowsBlueprint core-decision
export function assertVoteIsOpen(
  task: Pick<StoredTask, 'firstPointsAt'> | null,
  votes: readonly Pick<StoredVote, 'kind' | 'points' | 'castAt'>[],
  now: Date,
): asserts task is Pick<StoredTask, 'firstPointsAt'> {
  if (task === null) throw new CompetitionRefusalError('task-not-found');
  const firstPointsAt = selectFirstPointsAt(task, votes);
  if (decideTaskStatus(votes.map(readVote), firstPointsAt, now).kind !== 'voting') {
    throw new CompetitionRefusalError('vote-closed');
  }
}
