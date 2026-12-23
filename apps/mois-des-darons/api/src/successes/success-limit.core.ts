import type { TaskLimit } from '@domain/competition.types';
import { isLimitReached } from '@domain/task-limit.core';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';

// @FollowsBlueprint core-decision
export function assertLimitIsNotReached(
  limit: TaskLimit,
  validDeclarations: readonly Date[],
  now: Date,
): void {
  if (isLimitReached(limit, validDeclarations, now)) {
    throw new CompetitionRefusalError('limit-reached');
  }
}
