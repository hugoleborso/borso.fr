import { selectPhase } from '@domain/competition-phase.core';
import { CompetitionRefusalError } from '../errors/competition-refusal.types';

// @FollowsBlueprint core-decision
export function assertCompetitionIsOpen(now: Date): void {
  if (selectPhase(now) === 'over') throw new CompetitionRefusalError('competition-over');
}

export function assertGoalIsUnlocked(now: Date): void {
  assertCompetitionIsOpen(now);
  if (selectPhase(now) === 'running') throw new CompetitionRefusalError('goal-locked');
}
