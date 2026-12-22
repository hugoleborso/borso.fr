import { forgetCheapTrades } from '../cities/cities-access.core';
import type { SeatIndex } from '../game-settings.types';
import type { Deadline, GameState } from '../game-state.types';
import { addSeconds } from '../rules/deadline.core';
import { EMPTY_TURN_FLAGS, nextSeatAfter } from '../rules/game-access.core';
import type { RushPause, RushState } from './rush.types';

export const RUSH_CLOCK_MINIMUM_SECONDS = 20;
export const RUSH_CLOCK_MAXIMUM_SECONDS = 45;

export const MILLISECONDS_PER_SECOND = 1000;

export type RushGame = GameState & { readonly rush: RushState };

// @FollowsBlueprint core-decision
export function isRushClockAllowed(seconds: number): boolean {
  return (
    Number.isInteger(seconds) &&
    seconds >= RUSH_CLOCK_MINIMUM_SECONDS &&
    seconds <= RUSH_CLOCK_MAXIMUM_SECONDS
  );
}

export function isRushRunning(state: GameState): state is RushGame {
  return state.rush !== null;
}

function withoutClockDeadlines(deadlines: readonly Deadline[]): Deadline[] {
  return deadlines.filter(
    (deadline) => deadline.kind !== 'rush-roll' && deadline.kind !== 'turn-timer',
  );
}

export function scheduleRushRoll(
  state: GameState,
  rush: Omit<RushState, 'clock'>,
  rollAt: string,
): RushGame {
  return {
    ...state,
    phase: 'rush-live',
    turn: null,
    rush: { ...rush, clock: { kind: 'running', nextRollAt: rollAt } },
    deadlines: [...withoutClockDeadlines(state.deadlines), { kind: 'rush-roll', at: rollAt }],
  };
}

export function forgetIntervalFlags(state: GameState): GameState {
  return forgetCheapTrades({
    ...state,
    seats: state.seats.map((current) => ({ ...current, freeRoads: 0, thisTurn: EMPTY_TURN_FLAGS })),
  });
}

export function addClock(state: GameState, occurredAt: string): string {
  return addSeconds(occurredAt, state.settings.rushClockSeconds);
}

export function startRush(state: GameState, firstSeat: SeatIndex, occurredAt: string): RushGame {
  return scheduleRushRoll(
    forgetIntervalFlags(state),
    { interval: 0, votedDone: [], nextBlockerMover: firstSeat },
    addClock(state, occurredAt),
  );
}

export function pauseRush(
  state: RushGame,
  reason: RushPause,
  remainingMilliseconds: number,
): RushGame {
  return {
    ...state,
    phase: 'rush-paused',
    turn: null,
    rush: {
      ...state.rush,
      clock: {
        kind: 'paused',
        reason,
        remainingMilliseconds: Math.max(0, remainingMilliseconds),
      },
    },
    deadlines: withoutClockDeadlines(state.deadlines),
  };
}

export function measureMillisecondsUntil(rollAt: string, occurredAt: string): number {
  return Date.parse(rollAt) - Date.parse(occurredAt);
}

export function resumeRush(
  state: RushGame,
  paused: Extract<RushState['clock'], { readonly kind: 'paused' }>,
  occurredAt: string,
): RushGame {
  const mover = state.rush.nextBlockerMover;
  const remainingSeconds = paused.remainingMilliseconds / MILLISECONDS_PER_SECOND;
  return scheduleRushRoll(
    state,
    {
      ...state.rush,
      nextBlockerMover: paused.reason === 'seven' ? nextSeatAfter(state, mover) : mover,
    },
    addSeconds(occurredAt, remainingSeconds),
  );
}
