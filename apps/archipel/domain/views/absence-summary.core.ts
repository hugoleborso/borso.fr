import type { ActionRecord } from '../action.types';
import type { HandCardCounts } from '../board/board.types';
import type { SeatIndex } from '../game-settings.types';
import type { DiceRoll, GameState, TakeoverReason } from '../game-state.types';
import { reduceAll } from '../reduce.core';
import { requireSeat } from '../rules/game-access.core';
import { addCards, HAND_CARDS, readCount } from '../rules/hand.core';
import { createInitialState } from '../rules/initial-state.core';
import { countVictoryPoints } from '../rules/victory.core';
import { type AbsenceSummary, BUILT_PIECES, type BuiltPiece } from './live-message.types';
import { readActorSeat } from './record-view.core';
import type { ReplayLog } from './replay-view.types';
import type { Viewer } from './seat-view.types';

type PieceCounts = Readonly<Record<BuiltPiece, number>>;

interface Takeover {
  readonly index: number;
  readonly reason: TakeoverReason;
}

interface AbsenceTally {
  readonly state: GameState;
  readonly rolls: readonly DiceRoll[];
  readonly received: HandCardCounts;
  readonly stolen: HandCardCounts;
  readonly built: PieceCounts;
}

const NOTHING_BUILT: PieceCounts = {
  road: 0,
  ship: 0,
  settlement: 0,
  city: 0,
  'city-wall': 0,
  defender: 0,
  improvement: 0,
};

const ROLL_PROCEEDS: ReadonlySet<string> = new Set<ActionRecord['action']['type']>([
  'roll',
  'rush-rolled',
  'choose-gold',
  'choose-aqueduct-resource',
  'choose-pillaged-city',
  'choose-progress-reward',
  'discard-progress-card',
]);

function findCurrentTakeover(records: readonly ActionRecord[], seat: SeatIndex): Takeover | null {
  const index = records
    .map(
      ({ action }) =>
        (action.type === 'seat-taken-over' || action.type === 'seat-resumed') &&
        action.seat === seat,
    )
    .lastIndexOf(true);
  const action = records[index]?.action;
  return action?.type === 'seat-taken-over' ? { index, reason: action.reason } : null;
}

function selectGainedCards(before: HandCardCounts, after: HandCardCounts): HandCardCounts {
  return Object.fromEntries(
    HAND_CARDS.map((card) => [card, Math.max(0, readCount(after, card) - readCount(before, card))]),
  );
}

function countPiecesOnBoard({ roads, buildings, sea, cities }: GameState): PieceCounts {
  return {
    road: roads.length,
    ship: sea?.ships.length ?? 0,
    settlement: buildings.length,
    city: buildings.filter((building) => building.kind === 'city').length,
    'city-wall': cities?.cityWalls.length ?? 0,
    defender: cities?.defenders.length ?? 0,
    improvement: (cities?.seats ?? [])
      .flatMap(({ improvements }) => Object.values(improvements))
      .reduce((total, level) => total + level, 0),
  };
}

function addBuiltPieces(built: PieceCounts, before: PieceCounts, after: PieceCounts): PieceCounts {
  return BUILT_PIECES.reduce<PieceCounts>(
    (counts, piece) => ({
      ...counts,
      [piece]: counts[piece] + Math.max(0, after[piece] - before[piece]),
    }),
    built,
  );
}

function isTurnOf(record: ActionRecord, seat: SeatIndex): boolean {
  if (record.action.type === 'rush-rolled') return true;
  return record.action.type === 'roll' && readActorSeat(record) === seat;
}

function tallyRecord(tally: AbsenceTally, record: ActionRecord, seat: SeatIndex): AbsenceTally {
  const { type } = record.action;
  const before = tally.state;
  const state = reduceAll(before, [record]);
  const handBefore = requireSeat(before, seat).hand;
  const handAfter = requireSeat(state, seat).hand;
  const isOwn = readActorSeat(record) === seat;
  return {
    state,
    rolls: isTurnOf(record, seat) ? [...tally.rolls, ...state.diceHistory.slice(-1)] : tally.rolls,
    received: ROLL_PROCEEDS.has(type)
      ? addCards(tally.received, selectGainedCards(handBefore, handAfter))
      : tally.received,
    stolen:
      isOwn || type === 'confirm-trade'
        ? tally.stolen
        : addCards(tally.stolen, selectGainedCards(handAfter, handBefore)),
    built:
      isOwn && type !== 'relocate-defender'
        ? addBuiltPieces(tally.built, countPiecesOnBoard(before), countPiecesOnBoard(state))
        : tally.built,
  };
}

export function foldAbsence(
  readInitial: () => GameState,
  records: readonly ActionRecord[],
  seat: SeatIndex,
): AbsenceSummary | null {
  const takeover = findCurrentTakeover(records, seat);
  if (takeover === null) return null;
  const since = takeover.index + 1;
  const start = reduceAll(readInitial(), records.slice(0, since));
  const tally = records
    .slice(since)
    .reduce<AbsenceTally>((counted, record) => tallyRecord(counted, record, seat), {
      state: start,
      rolls: [],
      received: {},
      stolen: {},
      built: NOTHING_BUILT,
    });
  const [firstRoll, ...laterRolls] = tally.rolls;
  return {
    reason: takeover.reason,
    turns: tally.rolls.length,
    dice: firstRoll !== undefined && laterRolls.length === 0 ? firstRoll.dice : null,
    received: tally.received,
    stolen: tally.stolen,
    built: BUILT_PIECES.map((piece) => ({ piece, count: tally.built[piece] })).filter(
      ({ count }) => count > 0,
    ),
    points: {
      before: countVictoryPoints(start, seat),
      after: countVictoryPoints(tally.state, seat),
    },
  };
}

// @FollowsBlueprint core-view-hiding-what-only-one-reader-may-see
export function buildAbsenceSummary(
  log: Pick<ReplayLog, 'settings' | 'records'>,
  viewer: Viewer,
): AbsenceSummary | null {
  // Stryker disable next-line ConditionalExpression: equivalent mutant, a reader without a seat reads undefined, which no takeover names.
  if (viewer.kind !== 'seat') return null;
  return foldAbsence(() => createInitialState(log.settings), log.records, viewer.seat);
}
