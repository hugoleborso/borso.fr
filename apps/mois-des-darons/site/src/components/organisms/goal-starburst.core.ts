import type { CompetitionPhase } from '@domain/competition.types';

export type GoalStarburstView = 'hidden' | 'shown' | 'locked' | 'pickable';

export interface GoalStarburstFacts {
  readonly goalPoints: number | null;
  readonly phase: CompetitionPhase;
  readonly isChangeable: boolean;
}

// @FollowsBlueprint core-view-intent
export function selectGoalStarburstView(facts: GoalStarburstFacts): GoalStarburstView {
  const { goalPoints, phase, isChangeable } = facts;
  if (goalPoints === null) return phase === 'over' ? 'hidden' : 'pickable';
  if (!isChangeable || phase === 'over') return 'shown';
  return phase === 'before' ? 'pickable' : 'locked';
}
