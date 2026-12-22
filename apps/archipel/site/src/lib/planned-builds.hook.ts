import type { Action } from '@domain/action.types';
import type { SeatView } from '@domain/views/seat-view.types';
import type { BuildChoice } from './build-choices.core';
import {
  canPlanBuild,
  isPlanningTime,
  listStandingPlans,
  type PlannedBuild,
  selectPlanChoice,
  showPlanTargets,
  togglePlan,
} from './planned-builds.core';
import { updatePlans, usePlannedBuilds } from './planned-builds.store';

export interface BuildPlanning {
  readonly plans: readonly PlannedBuild[];
  readonly isPlanning: boolean;
  readonly canPlan: (choice: BuildChoice) => boolean;
  readonly showTargets: (shown: SeatView) => SeatView;
  readonly toggle: (action: Action) => void;
}

// @FollowsBlueprint hook-stateful-helper
export function useBuildPlanning(
  code: string,
  view: SeatView,
  chosen: BuildChoice | null,
): BuildPlanning {
  const plans = listStandingPlans(view, usePlannedBuilds(code));
  const choice = selectPlanChoice(view, chosen);
  return {
    plans,
    isPlanning: isPlanningTime(view),
    canPlan: (build) => canPlanBuild(view, plans, build),
    showTargets: (shown) => showPlanTargets(view, shown, plans, choice),
    toggle: (action) => updatePlans(code, () => togglePlan(plans, action)),
  };
}
