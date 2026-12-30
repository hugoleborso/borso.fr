import type { SeatView } from '@domain/views/seat-view.types';
import type { BuildChoice } from './build-choices.core';
import type { BottomMode } from './game-hand.core';
import { isOwingDecision, selectOwnSeat } from './game-screen.core';
import type { LogButtonShape } from './log-button.core';
import { selectPlanChoice } from './planned-builds.core';

export type BuildButtonShape = 'worded' | 'round';

export interface BuildAccess {
  readonly button: BuildButtonShape | null;
  readonly isInOwnSeat: boolean;
  readonly isPanelOpen: boolean;
}

export interface ActionRowState {
  readonly mode: BottomMode;
  readonly log: LogButtonShape | null;
  readonly chosenBuild: BuildChoice | null;
  readonly isPanelAsked: boolean;
}

function selectBuildButtonShape(
  view: SeatView,
  { log, chosenBuild }: ActionRowState,
): BuildButtonShape | null {
  if (log === null || log === 'round') return 'worded';
  const isPlacingPlan = selectPlanChoice(view, chosenBuild) !== null;
  return log === 'wide' && isPlacingPlan ? 'round' : null;
}

// @FollowsBlueprint core-decision
export function selectBuildAccess(view: SeatView, row: ActionRowState): BuildAccess {
  const canBuild = row.mode === 'build' && selectOwnSeat(view) !== null && !isOwingDecision(view);
  if (!canBuild) return { button: null, isInOwnSeat: false, isPanelOpen: false };
  const button = selectBuildButtonShape(view, row);
  return { button, isInOwnSeat: button === null, isPanelOpen: row.isPanelAsked };
}

export type ActionRowPlace = 'under-the-board' | 'beside-the-hand';

export function selectActionRowPlace(
  isWide: boolean,
  isSpectating: boolean,
): ActionRowPlace | null {
  if (!isWide) return 'under-the-board';
  return isSpectating ? null : 'beside-the-hand';
}
