import { decideTaskStatus } from '@domain/task-status.core';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import { readVote, type StoredVote } from './task-view.core';

// @FollowsBlueprint core-decision
export function assertVoteIsOpen(
  submittedAt: Date | null,
  votes: readonly Pick<StoredVote, 'kind' | 'points'>[],
  now: Date,
): void {
  if (submittedAt === null) throw new CompetitionRefusalError('task-not-found');
  if (decideTaskStatus(votes.map(readVote), submittedAt, now).kind !== 'voting') {
    throw new CompetitionRefusalError('vote-closed');
  }
}
