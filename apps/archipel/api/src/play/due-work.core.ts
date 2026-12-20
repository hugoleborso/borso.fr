import type { ServerEvent } from '@domain/action.types';
import type { Deadline, GameState } from '@domain/game-state.types';
import { requireSeat } from '@domain/rules/game-access.core';

export const MAXIMUM_DUE_RECORDS_PER_REQUEST = 12;

function readDueEvent(state: GameState, deadline: Deadline): ServerEvent | null {
  switch (deadline.kind) {
    case 'build-window':
      return { type: 'build-window-closed', seat: deadline.seat };
    case 'turn-timer':
      return requireSeat(state, deadline.seat).controller.kind === 'taken-over'
        ? null
        : { type: 'seat-taken-over', seat: deadline.seat, reason: 'turn-timer' };
    default:
      return null;
  }
}

// @FollowsBlueprint core-decision
export function selectDueEvent(state: GameState, now: Date): ServerEvent | null {
  const due = state.deadlines
    .filter((deadline) => Date.parse(deadline.at) <= now.getTime())
    .toSorted((left, right) => Date.parse(left.at) - Date.parse(right.at));
  for (const deadline of due) {
    const event = readDueEvent(state, deadline);
    if (event !== null) return event;
  }
  return null;
}
