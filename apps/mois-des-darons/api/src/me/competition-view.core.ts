import {
  COMPETITION_ENDS_AT,
  COMPETITION_STARTS_AT,
  selectPhase,
} from '@domain/competition-phase.core';
import type { CompetitionPhase } from '@domain/competition.types';

export interface CompetitionView {
  readonly phase: CompetitionPhase;
  readonly now: string;
  readonly startsAt: string;
  readonly endsAt: string;
}

// @FollowsBlueprint core-projection
export function projectCompetition(now: Date): CompetitionView {
  return {
    phase: selectPhase(now),
    now: now.toISOString(),
    startsAt: COMPETITION_STARTS_AT.toISOString(),
    endsAt: COMPETITION_ENDS_AT.toISOString(),
  };
}
