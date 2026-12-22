import { forgetCheapTrades } from '../cities/cities-access.core';
import type { SeatIndex } from '../game-settings.types';
import { fitOwedDecisions } from '../combinations/owed-decision.core';
import type { Deadline, GameState, PendingDecision } from '../game-state.types';
import { addSeconds, TAKEOVER_GRACE_MILLISECONDS } from '../rules/deadline.core';
import { EMPTY_TURN_FLAGS, nextSeatAfter } from '../rules/game-access.core';
import type { RushState } from './rush.types';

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

function withoutDeadlines(
  state: GameState,
  kinds: readonly Deadline['kind'][],
): readonly Deadline[] {
  return state.deadlines.filter((deadline) => !kinds.includes(deadline.kind));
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
    deadlines: [...withoutDeadlines(state, ['rush-roll']), { kind: 'rush-roll', at: rollAt }],
  };
}

function isDelayOf(deadline: Deadline, seat: SeatIndex): boolean {
  return deadline.kind === 'turn-timer' && deadline.seat === seat;
}

export function dropDecisionDelay(state: GameState, seat: SeatIndex): GameState {
  return {
    ...state,
    deadlines: state.deadlines.filter((deadline) => !isDelayOf(deadline, seat)),
  };
}

export function scheduleDecisionDelays(state: GameState, occurredAt: string): GameState {
  const owing = [...new Set(state.pending.map((decision) => decision.seat))];
  const kept = state.deadlines.filter(
    (deadline) => deadline.kind !== 'turn-timer' || owing.includes(deadline.seat),
  );
  const settledAt = addSeconds(occurredAt, TAKEOVER_GRACE_MILLISECONDS / MILLISECONDS_PER_SECOND);
  const raised = owing
    .filter((seat) => !kept.some((deadline) => isDelayOf(deadline, seat)))
    .map((seat): Deadline => ({ kind: 'turn-timer', seat, at: settledAt }));
  return { ...state, deadlines: [...kept, ...raised] };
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
    { ...forgetIntervalFlags(state), deadlines: withoutDeadlines(state, ['turn-timer']) },
    { interval: 0, votedDone: [], nextBlockerMover: firstSeat },
    addClock(state, occurredAt),
  );
}

export function pauseRush(
  state: RushGame,
  setAside: readonly PendingDecision[],
  occurredAt: string,
): GameState {
  const paused: RushGame = {
    ...state,
    phase: 'rush-paused',
    turn: null,
    rush: { ...state.rush, clock: { kind: 'paused', setAside } },
    deadlines: withoutDeadlines(state, ['rush-roll', 'turn-timer']),
  };
  return scheduleDecisionDelays(paused, occurredAt);
}

export function resumeRush(
  state: RushGame,
  setAside: readonly PendingDecision[],
  occurredAt: string,
): GameState {
  const resumed = scheduleRushRoll(
    { ...state, deadlines: withoutDeadlines(state, ['turn-timer']) },
    { ...state.rush, nextBlockerMover: nextSeatAfter(state, state.rush.nextBlockerMover) },
    addClock(state, occurredAt),
  );
  return scheduleDecisionDelays(fitOwedDecisions({ ...resumed, pending: setAside }), occurredAt);
}
