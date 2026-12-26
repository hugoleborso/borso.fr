import type { ActionRecord } from '../action.types';
import type { HandCardCounts } from '../board/board.types';
import { IMPROVEMENT_TRACKS } from '../cities/cities.types';
import type { SeatIndex } from '../game-settings.types';
import type { DiceRoll, GameState, TakeoverReason } from '../game-state.types';
import { reduceAll } from '../reduce.core';
import { requireSeat } from '../rules/game-access.core';
import { addCards, HAND_CARDS, readCount } from '../rules/hand.core';
import { createInitialState } from '../rules/initial-state.core';
import { countVictoryPoints } from '../rules/victory.core';
import { type AbsenceSummary, BUILT_PIECES, type BuiltPiece } from './live-message.types';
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
  const index = records.findLastIndex(
    ({ action }) =>
      (action.type === 'seat-taken-over' || action.type === 'seat-resumed') && action.seat === seat,
  );
  const action = records[index]?.action;
  return action?.type === 'seat-taken-over' ? { index, reason: action.reason } : null;
}

function selectGainedCards(before: HandCardCounts, after: HandCardCounts): HandCardCounts {
  return Object.fromEntries(
    HAND_CARDS.map(
      (card) => [card, readCount(after, card) - readCount(before, card)] as const,
    ).filter(([, gain]) => gain > 0),
  );
}

function countPieces(state: GameState, seat: SeatIndex): PieceCounts {
  const { cities } = state;
  const buildings = state.buildings.filter((building) => building.seat === seat);
  const improvements = cities?.seats.find((entry) => entry.seat === seat)?.improvements;
  return {
    road: state.roads.filter((road) => road.seat === seat).length,
    ship: state.sea?.ships.filter((ship) => ship.seat === seat).length ?? 0,
    settlement: buildings.length,
    city: buildings.filter((building) => building.kind === 'city').length,
    'city-wall': buildings.filter((building) => cities?.cityWalls.includes(building.vertex)).length,
    defender: cities?.defenders.filter((defender) => defender.seat === seat).length ?? 0,
    improvement: IMPROVEMENT_TRACKS.reduce(
      (total, track) => total + (improvements?.[track] ?? 0),
      0,
    ),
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

function isPlayedBy(record: ActionRecord, seat: SeatIndex): boolean {
  return record.actor.kind !== 'clock' && record.actor.seat === seat;
}

function isTurnOf(record: ActionRecord, seat: SeatIndex): boolean {
  if (record.action.type === 'rush-rolled') return true;
  return record.action.type === 'roll' && isPlayedBy(record, seat);
}

function tallyRecord(tally: AbsenceTally, record: ActionRecord, seat: SeatIndex): AbsenceTally {
  const { type } = record.action;
  const before = tally.state;
  const state = reduceAll(before, [record]);
  const handBefore = requireSeat(before, seat).hand;
  const handAfter = requireSeat(state, seat).hand;
  const isOwn = isPlayedBy(record, seat);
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
        ? addBuiltPieces(tally.built, countPieces(before, seat), countPieces(state, seat))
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
  if (viewer.kind !== 'seat') return null;
  return foldAbsence(() => createInitialState(log.settings), log.records, viewer.seat);
}
