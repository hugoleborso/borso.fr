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

function isOwingTheSameAnswer(state: GameState, record: ActionRecord, seat: SeatIndex): boolean {
  if (record.actor.kind !== 'bot') return false;
  const { action } = record;
  switch (action.type) {
    case 'answer-trade':
      return isAwaitingAnswerOf(state, action.offer, seat);
    case 'pass-build-window':
      return state.phase === 'build-window';
    case 'vote-done':
      return state.phase === 'rush-live';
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

// @FollowsBlueprint core-decision
export function selectBotMoment(
  state: GameState,
  records: readonly ActionRecord[],
  seat: SeatIndex,
): string | null {
  const last = records.at(-1);
  if (last === undefined) return null;
  if (isOwingTheSameAnswer(state, last, seat)) return last.at;
  const paced =
    state.phase === 'rush-live'
      ? (records.findLast((record) => !isPlayedByHand(record)) ?? last)
      : last;
  const moments = [computeRestedAt(state, paced), ...listOfferMoments(state, records, seat)];
  return new Date(Math.max(...moments)).toISOString();
}

export function sortByOldestMove(
  seats: readonly SeatIndex[],
  records: readonly ActionRecord[],
): SeatIndex[] {
  const lastMoveOf = (seat: SeatIndex): number =>
    records.findLastIndex((record) => record.actor.kind === 'bot' && record.actor.seat === seat);
  return seats.toSorted((left, right) => lastMoveOf(left) - lastMoveOf(right));
}
