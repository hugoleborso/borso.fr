import type { Refusal } from '../action.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState, PendingDecision } from '../game-state.types';
import { listSeatsAfter } from '../rules/game-access.core';
import { countPublicVictoryPoints } from '../rules/victory.core';

export interface ProgressEffect {
  readonly refusal: Refusal | null;
  readonly change: (state: GameState) => GameState;
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function describeEffect(
  refusal: Refusal | null,
  change: (state: GameState) => GameState,
): ProgressEffect {
  return { refusal, change };
}

export function raiseDecisions(state: GameState, decisions: readonly PendingDecision[]): GameState {
  return { ...state, phase: 'awaiting-decisions', pending: [...state.pending, ...decisions] };
}

export function resumeAfterDecisions(state: GameState): GameState {
  return state.pending.length === 0 ? { ...state, phase: 'main' } : state;
}

export function listRicherSeats(state: GameState, seat: SeatIndex): SeatIndex[] {
  const own = countPublicVictoryPoints(state, seat);
  return listSeatsAfter(state, seat).filter(
    (other) => countPublicVictoryPoints(state, other) > own,
  );
}

export function listSeatsAsRich(state: GameState, seat: SeatIndex): SeatIndex[] {
  const own = countPublicVictoryPoints(state, seat);
  return listSeatsAfter(state, seat).filter(
    (other) => countPublicVictoryPoints(state, other) >= own,
  );
}
