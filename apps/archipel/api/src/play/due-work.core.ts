import type { ActionRecord, ServerEvent } from '@domain/action.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { Deadline, GameState, SeatController, TradeOffer } from '@domain/game-state.types';
import { requireBuildWindow, requireSeat } from '@domain/rules/game-access.core';
import { listTakeoverDeadlines } from '@domain/rules/deadline.core';
import { isRushRunning } from '@domain/rush/rush-clock.core';
import { selectSetupSeat } from '@domain/rules/setup.core';
import type { SeatAbsence } from '@domain/views/live-message.types';
import { selectBotMoment, sortByOldestMove } from './bot-pace.core';

export const MAXIMUM_DUE_RECORDS_PER_REQUEST = 12;
export const STALL_THRESHOLD_MILLISECONDS = 60_000;

export type DueWork =
  | { readonly kind: 'event'; readonly event: ServerEvent }
  | { readonly kind: 'bot'; readonly seat: SeatIndex }
  | { readonly kind: 'forced-steal' };

export interface Presence {
  readonly connectedSeats: readonly SeatIndex[];
  readonly absences: readonly SeatAbsence[];
  readonly callerSeat: SeatIndex | null;
}

export interface DueContext {
  readonly presence: Presence;
  readonly records: readonly ActionRecord[];
  readonly now: Date;
}

const RESTING_PHASES: ReadonlySet<GameState['phase']> = new Set(['lobby', 'finished']);
const TRADING_PHASES: ReadonlySet<GameState['phase']> = new Set(['main', 'rush-live']);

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

function isWaitingForAPlayer(state: GameState, offer: TradeOffer): boolean {
  return offer.recipients.some(
    (recipient) =>
      !isBotDriven(readController(state, recipient)) &&
      !offer.answers.some((entry) => entry.seat === recipient),
  );
}

function isHeldByItsOffer(state: GameState, seat: SeatIndex): boolean {
  return state.trades.some(
    (offer) => offer.from === seat && offer.expiresAt !== null && isWaitingForAPlayer(state, offer),
  );
}

function fitToOwnOffer(state: GameState, seat: SeatIndex, restedAt: string): string {
  const expiresAt = state.trades.find((offer) => offer.from === seat)?.expiresAt ?? null;
  if (expiresAt === null) return restedAt;
  if (isHeldByItsOffer(state, seat)) return expiresAt;
  return new Date(Math.min(Date.parse(restedAt), Date.parse(expiresAt))).toISOString();
}

function listBotDeadlines(state: GameState, records: readonly ActionRecord[]): Deadline[] {
  const bots = listOwingSeats(state).filter((seat) => isBotDriven(readController(state, seat)));
  const queue = state.phase === 'rush-live' ? sortByOldestMove(bots, records) : bots;
  return queue.flatMap((seat): Deadline[] => {
    const restedAt = selectBotMoment(state, records, seat);
    return restedAt === null
      ? []
      : [{ kind: 'bot-due', seat, at: fitToOwnOffer(state, seat, restedAt) }];
  });
}

export interface ForcedSteal {
  readonly seat: SeatIndex;
  readonly victim: SeatIndex;
}

export function findForcedSteal(state: GameState): ForcedSteal | null {
  const steal = state.pending.find((decision) => decision.kind === 'steal');
  if (steal === undefined) return null;
  const [victim, ...others] = steal.victims;
  return victim === undefined || others.length > 0 ? null : { seat: steal.seat, victim };
}

function listStealDeadlines(state: GameState, records: readonly ActionRecord[]): Deadline[] {
  const steal = findForcedSteal(state);
  const last = records.at(-1);
  return steal === null || last === undefined
    ? []
    : [{ kind: 'forced-steal', seat: steal.seat, at: last.at }];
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
  records: readonly ActionRecord[],
): Deadline[] {
  return [
    ...listStealDeadlines(state, records),
    ...state.deadlines.filter((deadline) => isLiveDeadline(state, deadline)),
    ...listBotDeadlines(state, records),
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
    case 'forced-steal':
      return { kind: 'forced-steal' };
  }
}

function isResumable(state: GameState, seat: SeatIndex): boolean {
  const controller = readController(state, seat);
  if (controller.kind !== 'taken-over' || controller.reason === 'absent') return false;
  const delay = state.deadlines.find(
    (deadline) => deadline.kind === 'turn-timer' && deadline.seat === seat,
  );
  if (delay !== undefined) return Date.parse(delay.at) > Date.parse(controller.since);
  return isRushRunning(state) || !listOwingSeats(state).includes(seat);
}

function listResumptions(state: GameState): DueWork[] {
  if (RESTING_PHASES.has(state.phase)) return [];
  return state.seats
    .filter((current) => isResumable(state, current.seat))
    .map((current): DueWork => ({
      kind: 'event',
      event: { type: 'seat-resumed', seat: current.seat },
    }));
}

export function isFrozen(presence: Presence): boolean {
  return presence.connectedSeats.length === 0 && presence.callerSeat === null;
}

export function selectDueWork(state: GameState, context: DueContext): DueWork[] {
  if (isFrozen(context.presence)) return [];
  const due = listScheduledDeadlines(state, context.presence.absences, context.records)
    .filter((deadline) => Date.parse(deadline.at) <= context.now.getTime())
    .map((deadline) => readDeadlineWork(state, deadline));
  return [...listResumptions(state), ...due];
}

export function selectResumption(state: GameState, seat: SeatIndex): ServerEvent | null {
  if (RESTING_PHASES.has(state.phase)) return null;
  return readController(state, seat).kind === 'taken-over' ? { type: 'seat-resumed', seat } : null;
}

export function withScheduledDeadlines(
  state: GameState,
  absences: readonly SeatAbsence[],
  records: readonly ActionRecord[],
): GameState {
  return { ...state, deadlines: listScheduledDeadlines(state, absences, records) };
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
  records: readonly ActionRecord[],
  now: Date,
): StalledGameError | null {
  if (RESTING_PHASES.has(state.phase) || presence.connectedSeats.length === 0) return null;
  const stalled = listScheduledDeadlines(state, presence.absences, records).find(
    (deadline) => now.getTime() - Date.parse(deadline.at) > STALL_THRESHOLD_MILLISECONDS,
  );
  return stalled === undefined ? null : new StalledGameError(stalled, now);
}
