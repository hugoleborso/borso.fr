import type { Action } from '@domain/action.types';
import type { SeatView } from '@domain/views/seat-view.types';
import type { BuildChoice } from './build-choices.core';
import {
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
    showTargets: (shown) => showPlanTargets(view, shown, plans, choice),
    toggle: (action) => updatePlans(code, () => togglePlan(plans, action)),
  };
}
