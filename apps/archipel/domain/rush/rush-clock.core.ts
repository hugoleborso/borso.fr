import type { SeatIndex } from '../game-settings.types';
import type { Deadline, GameState } from '../game-state.types';
import { startSeven } from '../rules/blocker.core';
import { addSeconds } from '../rules/deadline.core';
import { BLOCKER_TOTAL, drawBalancedPair, sumDice } from '../rules/dice.core';
import { EMPTY_TURN_FLAGS, nextSeatAfter } from '../rules/game-access.core';
import {
  acceptPlay,
  type Play,
  type PlayContext,
  refusePlay,
  requireOutcome,
} from '../rules/play.core';
import { produceResources } from '../rules/production.core';
import type { RushPause, RushState } from './rush.types';

export const RUSH_CLOCK_MINIMUM_SECONDS = 20;
export const RUSH_CLOCK_MAXIMUM_SECONDS = 45;

const MILLISECONDS_PER_SECOND = 1000;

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

function forgetIntervalFlags(state: GameState): GameState {
  return {
    ...state,
    seats: state.seats.map((current) => ({ ...current, freeRoads: 0, thisTurn: EMPTY_TURN_FLAGS })),
  };
}

function addClock(state: GameState, occurredAt: string): string {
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

function rollRush(state: RushGame, context: PlayContext): GameState {
  const dice = requireOutcome(context, 'dice');
  const balancedDice = state.decks.balancedDice;
  const rush: RushState = { ...state.rush, interval: state.rush.interval + 1, votedDone: [] };
  const rolled: RushGame = {
    ...forgetIntervalFlags(state),
    rush,
    trades: [],
    decks: {
      ...state.decks,
      balancedDice: balancedDice === null ? null : drawBalancedPair(balancedDice, dice),
    },
    diceHistory: [
      ...state.diceHistory,
      { revision: context.revision, dice, eventDie: null, roller: null },
    ],
  };
  const total = sumDice(dice);
  if (total === BLOCKER_TOTAL) {
    const seven = { ...startSeven(rolled, rush.nextBlockerMover), rush };
    return pauseRush(seven, 'seven', state.settings.rushClockSeconds * MILLISECONDS_PER_SECOND);
  }
  return scheduleRushRoll(produceResources(rolled, total), rush, addClock(state, context.at));
}

export function prepareRushRoll(state: GameState, interval: number): Play {
  if (!isRushRunning(state) || state.phase !== 'rush-live' || state.rush.interval !== interval) {
    return refusePlay('wrong-phase');
  }
  return acceptPlay((context) => rollRush(state, context));
}
