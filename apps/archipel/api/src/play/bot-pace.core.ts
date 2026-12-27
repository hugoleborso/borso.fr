import type { ActionRecord } from '@domain/action.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { GameState } from '@domain/game-state.types';

export const BOT_REST_MILLISECONDS = 1500;
export const BOT_REST_AFTER_ROLL_MILLISECONDS = 2500;
export const BOT_REST_BETWEEN_TURNS_MILLISECONDS = 2500;

type EntryType = ActionRecord['action']['type'];

const ROLLS: ReadonlySet<EntryType> = new Set<EntryType>(['roll', 'rush-rolled']);
const TURN_ENDS: ReadonlySet<EntryType> = new Set<EntryType>([
  'end-turn',
  'pass-build-window',
  'build-window-closed',
]);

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

function selectRest(state: GameState, record: ActionRecord): number {
  const { type } = record.action;
  if (ROLLS.has(type)) return BOT_REST_AFTER_ROLL_MILLISECONDS;
  const isTurnStarting = state.phase === 'roll' && TURN_ENDS.has(type);
  return isTurnStarting ? BOT_REST_BETWEEN_TURNS_MILLISECONDS : BOT_REST_MILLISECONDS;
}

function computeRestedAt(state: GameState, record: ActionRecord): number {
  return Date.parse(record.at) + selectRest(state, record);
}

function isAwaitingAnswerOf(state: GameState, offerId: number, seat: SeatIndex): boolean {
  return state.trades.some(
    (offer) =>
      offer.id === offerId &&
      offer.recipients.includes(seat) &&
      !offer.answers.some((entry) => entry.seat === seat),
  );
}

export function isOwingTheSameAnswer(
  state: GameState,
  last: ActionRecord | undefined,
  seat: SeatIndex,
): boolean {
  if (last?.actor.kind !== 'bot') return false;
  const { action } = last;
  switch (action.type) {
    case 'answer-trade':
      return isAwaitingAnswerOf(state, action.offer, seat);
    case 'pass-build-window':
      return state.phase === 'build-window';
    case 'vote-done':
      return state.phase === 'rush-live';
    case 'move-blocker':
    case 'steal':
      return false;
    default:
      return state.pending.some(
        (decision) => decision.seat === seat && decision.kind === action.type,
      );
  }
}

function listOfferMoments(
  state: GameState,
  records: readonly ActionRecord[],
  seat: SeatIndex,
): number[] {
  return records
    .filter((record) => isAwaitingAnswerOf(state, record.revision, seat))
    .map((record) => computeRestedAt(state, record));
}

function isPlayedByHand(record: ActionRecord): boolean {
  return record.actor.kind === 'seat';
}

export function findLastMove(records: readonly ActionRecord[]): ActionRecord | undefined {
  return records.findLast((record) => record.action.type !== 'seat-resumed');
}

function computeBotMoment(
  state: GameState,
  records: readonly ActionRecord[],
  last: ActionRecord,
  seat: SeatIndex,
): number {
  const paced =
    state.phase === 'rush-live'
      ? findLastMove(records.filter((record) => !isPlayedByHand(record)))
      : last;
  return Math.max(computeRestedAt(state, paced ?? last), ...listOfferMoments(state, records, seat));
}

// @FollowsBlueprint core-decision
export function selectBotMoment(
  state: GameState,
  records: readonly ActionRecord[],
  seat: SeatIndex,
): string | null {
  const last = findLastMove(records);
  return last === undefined
    ? null
    : new Date(computeBotMoment(state, records, last, seat)).toISOString();
}

type Entry = ActionRecord['action'];

function readAnsweredOffer(entry: Entry): number | null {
  // Stryker disable next-line ConditionalExpression: equivalent mutant, no other answer two bots share carries an offer
  return entry.type === 'answer-trade' ? entry.offer : null;
}

function isJoiningTheLastAnswer(
  state: GameState,
  last: ActionRecord,
  bot: SeatIndex,
  entry: Entry,
): boolean {
  return (
    last.action.type === entry.type &&
    readAnsweredOffer(last.action) === readAnsweredOffer(entry) &&
    isOwingTheSameAnswer(state, last, bot)
  );
}

function isClosingAnExpiredOffer(state: GameState, entry: Entry, moment: string): boolean {
  if (entry.type !== 'confirm-trade' && entry.type !== 'withdraw-trade') return false;
  const expiresAt = state.trades.find((offer) => offer.id === entry.offer)?.expiresAt ?? null;
  // Stryker disable next-line ConditionalExpression: equivalent mutant, a null date parses to NaN, which is never earlier
  return expiresAt !== null && Date.parse(expiresAt) <= Date.parse(moment);
}

function isForcedSteal(state: GameState, entry: Entry): boolean {
  return entry.type === 'steal' && findForcedSteal(state) !== null;
}

export function didPlayersSeeTheLastMove(
  state: GameState,
  records: readonly ActionRecord[],
  bot: SeatIndex,
  entry: Entry,
  moment: string,
): boolean {
  const last = findLastMove(records);
  if (last === undefined) return false;
  return (
    Date.parse(moment) >= computeBotMoment(state, records, last, bot) ||
    isJoiningTheLastAnswer(state, last, bot, entry) ||
    isClosingAnExpiredOffer(state, entry, moment) ||
    isForcedSteal(state, entry)
  );
}

export function sortByOldestMove(
  seats: readonly SeatIndex[],
  records: readonly ActionRecord[],
): SeatIndex[] {
  const lastMoveOf = (seat: SeatIndex): number =>
    records.findLastIndex((record) => record.actor.kind === 'bot' && record.actor.seat === seat);
  return seats.toSorted((left, right) => lastMoveOf(left) - lastMoveOf(right));
}
