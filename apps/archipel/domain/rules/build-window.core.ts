import type { Refusal } from '../action.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { nextSeatAfter, requireBuildWindow, requireTurn } from './game-access.core';
import { decidePlay, type Play } from './play.core';
import { startTurn } from './turn-flow.core';

// @FollowsBlueprint core-decision
export function closeBuildWindow(state: GameState, occurredAt: string): GameState {
  const turn = requireTurn(state);
  return startTurn(
    state,
    nextSeatAfter(state, requireBuildWindow(state).seat),
    turn.number + 1,
    occurredAt,
  );
}

function refusePass(state: GameState, seat: SeatIndex): Refusal | null {
  if (state.phase !== 'build-window') return 'wrong-phase';
  return requireBuildWindow(state).remaining.includes(seat) ? null : 'not-your-turn';
}

export function preparePassBuildWindow(state: GameState, seat: SeatIndex): Play {
  return decidePlay(refusePass(state, seat), (context) => {
    const turn = requireTurn(state);
    const window = requireBuildWindow(state);
    const remaining = window.remaining.filter((waiting) => waiting !== seat);
    if (remaining.length === 0) return closeBuildWindow(state, context.at);
    return { ...state, turn: { ...turn, buildWindow: { ...window, remaining } } };
  });
}

export function prepareCloseBuildWindow(state: GameState, seat: SeatIndex): Play {
  const isOpenForSeat = state.phase === 'build-window' && requireBuildWindow(state).seat === seat;
  return decidePlay(isOpenForSeat ? null : 'wrong-phase', (context) =>
    closeBuildWindow(state, context.at),
  );
}
