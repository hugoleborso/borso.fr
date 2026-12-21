import type { ServerEvent } from '@domain/action.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { Deadline, GameState, SeatController } from '@domain/game-state.types';
import { requireBuildWindow, requireSeat } from '@domain/rules/game-access.core';
import { isRushRunning } from '@domain/rush/rush-clock.core';
import { selectSetupSeat } from '@domain/rules/setup.core';
import type { SeatAbsence } from '@domain/views/live-message.types';

export const MAXIMUM_DUE_RECORDS_PER_REQUEST = 12;
export const BOT_THINK_MILLISECONDS = 2000;
export const TAKEOVER_GRACE_MILLISECONDS = 30_000;
export const STALL_THRESHOLD_MILLISECONDS = 60_000;

export type DueWork =
  | { readonly kind: 'event'; readonly event: ServerEvent }
  | { readonly kind: 'bot'; readonly seat: SeatIndex };

export interface Presence {
  readonly connectedSeats: readonly SeatIndex[];
  readonly absences: readonly SeatAbsence[];
  readonly callerSeat: SeatIndex | null;
}

export interface DueContext {
  readonly presence: Presence;
  readonly lastRecordAt: string | null;
  readonly now: Date;
  readonly isChainingBots: boolean;
}

const RESTING_PHASES: ReadonlySet<GameState['phase']> = new Set(['lobby', 'finished']);
const TRADING_PHASES: ReadonlySet<GameState['phase']> = new Set(['main', 'rush-live']);

function later(moment: string, milliseconds: number): string {
  return new Date(Date.parse(moment) + milliseconds).toISOString();
}

function readController(state: GameState, seat: SeatIndex): SeatController {
  return requireSeat(state, seat).controller;
}

// @FollowsBlueprint core-decision
export function isBotDriven(controller: SeatController): boolean {
  return controller.kind !== 'human';
}

function listTurnSeats(state: GameState): SeatIndex[] {
  if (state.setup !== null) return [selectSetupSeat(state)];
  if (state.phase === 'build-window') return [...requireBuildWindow(state).remaining];
  if (isRushRunning(state)) {
    const voted = state.rush.votedDone;
    return state.phase === 'rush-live'
      ? state.seats.map((current) => current.seat).filter((seat) => !voted.includes(seat))
      : [];
  }
  return state.turn === null || state.phase === 'awaiting-decisions' ? [] : [state.turn.seat];
}

function listTradingSeats(state: GameState): SeatIndex[] {
  if (!TRADING_PHASES.has(state.phase)) return [];
  return state.trades.flatMap((offer) => {
    const waiting = offer.recipients.filter(
      (seat) => !offer.answers.some((entry) => entry.seat === seat),
    );
    return waiting.length === 0 ? [offer.from] : waiting;
  });
}

export function listOwingSeats(state: GameState): SeatIndex[] {
  if (RESTING_PHASES.has(state.phase)) return [];
  const owing = [
    ...state.pending.map((decision) => decision.seat),
    ...listTradingSeats(state),
    ...listTurnSeats(state),
  ];
  return [...new Set(owing)];
}

function listBotDeadlines(state: GameState, lastRecordAt: string | null): Deadline[] {
  if (lastRecordAt === null) return [];
  const dueAt = later(lastRecordAt, BOT_THINK_MILLISECONDS);
  return listOwingSeats(state)
    .filter((seat) => isBotDriven(readController(state, seat)))
    .map((seat): Deadline => ({ kind: 'bot-due', seat, at: dueAt }));
}

function listTakeoverDeadlines(state: GameState, absences: readonly SeatAbsence[]): Deadline[] {
  if (RESTING_PHASES.has(state.phase)) return [];
  return absences
    .filter((absence) => readController(state, absence.seat).kind === 'human')
    .map((absence): Deadline => ({
      kind: 'takeover',
      seat: absence.seat,
      at: later(absence.since, TAKEOVER_GRACE_MILLISECONDS),
    }));
}

function listOfferDeadlines(state: GameState): Deadline[] {
  return state.trades.flatMap((offer): Deadline[] =>
    offer.expiresAt === null
      ? []
      : [{ kind: 'trade-expiry', offer: offer.id, at: offer.expiresAt }],
  );
}

function isLiveDeadline(state: GameState, deadline: Deadline): boolean {
  return deadline.kind !== 'turn-timer' || readController(state, deadline.seat).kind === 'human';
}

export function listScheduledDeadlines(
  state: GameState,
  absences: readonly SeatAbsence[],
  lastRecordAt: string | null,
): Deadline[] {
  return [
    ...state.deadlines.filter((deadline) => isLiveDeadline(state, deadline)),
    ...listBotDeadlines(state, lastRecordAt),
    ...listTakeoverDeadlines(state, absences),
    ...listOfferDeadlines(state),
  ].toSorted((left, right) => Date.parse(left.at) - Date.parse(right.at));
}

function readDeadlineWork(state: GameState, deadline: Deadline): DueWork {
  switch (deadline.kind) {
    case 'rush-roll':
      return { kind: 'event', event: { type: 'rush-rolled', interval: state.rush?.interval ?? 0 } };
    case 'build-window':
      return { kind: 'event', event: { type: 'build-window-closed', seat: deadline.seat } };
    case 'turn-timer':
      return {
        kind: 'event',
        event: { type: 'seat-taken-over', seat: deadline.seat, reason: 'turn-timer' },
      };
    case 'takeover':
      return {
        kind: 'event',
        event: { type: 'seat-taken-over', seat: deadline.seat, reason: 'absent' },
      };
    case 'trade-expiry':
      return { kind: 'event', event: { type: 'offer-expired', offer: deadline.offer } };
    case 'bot-due':
      return { kind: 'bot', seat: deadline.seat };
  }
}

function isResumable(state: GameState, seat: SeatIndex, presence: Presence): boolean {
  const controller = readController(state, seat);
  if (controller.kind !== 'taken-over') return false;
  return controller.reason === 'absent'
    ? presence.connectedSeats.includes(seat)
    : !listOwingSeats(state).includes(seat);
}

function listResumptions(state: GameState, presence: Presence): DueWork[] {
  if (RESTING_PHASES.has(state.phase)) return [];
  return state.seats
    .filter((current) => isResumable(state, current.seat, presence))
    .map((current): DueWork => ({
      kind: 'event',
      event: { type: 'seat-resumed', seat: current.seat },
    }));
}

function isDue(deadline: Deadline, context: DueContext): boolean {
  if (deadline.kind === 'bot-due' && context.isChainingBots) return true;
  return Date.parse(deadline.at) <= context.now.getTime();
}

export function isFrozen(presence: Presence): boolean {
  return presence.connectedSeats.length === 0 && presence.callerSeat === null;
}

export function selectDueWork(state: GameState, context: DueContext): DueWork[] {
  if (isFrozen(context.presence)) return [];
  const due = listScheduledDeadlines(state, context.presence.absences, context.lastRecordAt)
    .filter((deadline) => isDue(deadline, context))
    .map((deadline) => readDeadlineWork(state, deadline));
  return [...listResumptions(state, context.presence), ...due];
}

export function selectResumption(state: GameState, seat: SeatIndex): ServerEvent | null {
  if (RESTING_PHASES.has(state.phase)) return null;
  return readController(state, seat).kind === 'taken-over' ? { type: 'seat-resumed', seat } : null;
}

export function selectReturnResumption(state: GameState, seat: SeatIndex): ServerEvent | null {
  const controller = readController(state, seat);
  // Stryker disable next-line ConditionalExpression: equivalent mutant, only a taken-over controller carries a reason.
  const isAbsentTakeover = controller.kind === 'taken-over' && controller.reason === 'absent';
  return isAbsentTakeover ? selectResumption(state, seat) : null;
}

export function withScheduledDeadlines(
  state: GameState,
  absences: readonly SeatAbsence[],
  lastRecordAt: string | null,
): GameState {
  return { ...state, deadlines: listScheduledDeadlines(state, absences, lastRecordAt) };
}

export class StalledGameError extends Error {
  public readonly deadline: Deadline;

  public constructor(deadline: Deadline, now: Date) {
    const late = now.getTime() - Date.parse(deadline.at);
    super(`The ${deadline.kind} deadline of ${deadline.at} was still due ${late} ms later`);
    this.name = 'StalledGameError';
    this.deadline = deadline;
  }
}

export function findStall(
  state: GameState,
  presence: Presence,
  lastRecordAt: string | null,
  now: Date,
): StalledGameError | null {
  if (RESTING_PHASES.has(state.phase) || presence.connectedSeats.length === 0) return null;
  const stalled = listScheduledDeadlines(state, presence.absences, lastRecordAt).find(
    (deadline) => now.getTime() - Date.parse(deadline.at) > STALL_THRESHOLD_MILLISECONDS,
  );
  return stalled === undefined ? null : new StalledGameError(stalled, now);
}
