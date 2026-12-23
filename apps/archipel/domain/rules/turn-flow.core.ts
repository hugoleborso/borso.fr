import { forgetCheapTrades } from '../cities/cities-access.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { clearBuildWindowDeadline, scheduleBuildWindow, scheduleTurnTimer } from './deadline.core';
import {
  EMPTY_TURN_FLAGS,
  listSeatsAfter,
  nextSeatAfter,
  refuseTurnAction,
  requireTurn,
} from './game-access.core';
import { decidePlay, type Play } from './play.core';

export const BUILD_WINDOW_MINIMUM_SEATS = 5;

// @FollowsBlueprint core-decision
export function startTurn(
  state: GameState,
  seat: SeatIndex,
  number: number,
  occurredAt: string,
): GameState {
  const started: GameState = {
    ...state,
    phase: 'roll',
    turn: { seat, number, hasRolled: false, buildWindow: null },
    seats: state.seats.map((current) => ({ ...current, freeRoads: 0, thisTurn: EMPTY_TURN_FLAGS })),
  };
  return scheduleTurnTimer(clearBuildWindowDeadline(forgetCheapTrades(started)), seat, occurredAt);
}

export function prepareEndTurn(state: GameState, seat: SeatIndex): Play {
  return decidePlay(refuseTurnAction(state, seat, ['main']), (context) => {
    const turn = requireTurn(state);
    const ended: GameState = { ...state, trades: [] };
    if (state.seats.length < BUILD_WINDOW_MINIMUM_SEATS) {
      return startTurn(ended, nextSeatAfter(state, seat), turn.number + 1, context.at);
    }
    const windowOpen: GameState = {
      ...ended,
      phase: 'build-window',
      turn: { ...turn, buildWindow: { seat, remaining: listSeatsAfter(state, seat) } },
    };
    return scheduleBuildWindow(windowOpen, seat, context.at);
  });
}
