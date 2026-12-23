import type { CompetitionPhase } from '@domain/competition.types';
import { isConsentQuery } from '../lib/navigation.core';

interface SignedInVisit {
  readonly query: string;
  readonly isGoalAsked: boolean;
  readonly phase: CompetitionPhase;
}

type RootView = 'consent' | 'goal' | 'screen';

// @FollowsBlueprint core-view-intent
export function selectRootView({ query, isGoalAsked, phase }: SignedInVisit): RootView {
  if (isConsentQuery(query)) return 'consent';
  return isGoalAsked && phase !== 'over' ? 'goal' : 'screen';
}
