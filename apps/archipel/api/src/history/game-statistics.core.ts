import type { ActionRecord } from '@domain/action.types';
import type { Resource } from '@domain/board/board.types';
import type { GameSettings, SeatIndex } from '@domain/game-settings.types';
import type { GameState } from '@domain/game-state.types';
import { IllegalStateError } from '@domain/illegal-state.core';
import { reduceRecord } from '@domain/reduce.core';
import { measureLongestRoad } from '@domain/rules/award.core';
import { sumDice } from '@domain/rules/dice.core';
import { countCards, readCount } from '@domain/rules/hand.core';
import { requireSeat } from '@domain/rules/game-access.core';
import { createInitialState } from '@domain/rules/initial-state.core';
import { countVictoryPoints } from '@domain/rules/victory.core';
import type {
  AwardHolder,
  DiceCount,
  GameStatistics,
  KeyMoment,
  PointsMoment,
  ResourceCounts,
  SeatTally,
} from './history.types';

const LOWEST_SUM = 2;
const HIGHEST_SUM = 12;
const MOST_LIKELY_SUM = 7;
const PAIRS_OF_TWO_DICE = 36;
const WAYS_AT_MOST_LIKELY_SUM = 6;
const MILLISECONDS_PER_SECOND = 1000;

const PRODUCING_ENTRIES: ReadonlySet<string> = new Set(['roll', 'rush-rolled']);

interface Walk {
  readonly state: GameState;
  readonly tallies: readonly SeatTally[];
  readonly pointsOverTime: readonly PointsMoment[];
  readonly keyMoments: readonly KeyMoment[];
}

function noResources(): ResourceCounts {
  return { wood: 0, brick: 0, wheat: 0, wool: 0, ore: 0 };
}

function emptyTally(seat: SeatIndex): SeatTally {
  return {
    seat,
    received: noResources(),
    lostToBlocker: 0,
    lostToDiscard: 0,
    tradesWithPlayers: 0,
    tradesWithBank: 0,
  };
}

// @FollowsBlueprint core-decision
export function countWaysToRoll(sum: number): number {
  return WAYS_AT_MOST_LIKELY_SUM - Math.abs(MOST_LIKELY_SUM - sum);
}

export function countDice(state: GameState): DiceCount[] {
  const total = state.diceHistory.length;
  return Array.from({ length: HIGHEST_SUM - LOWEST_SUM + 1 }, (_, offset) => {
    const sum = LOWEST_SUM + offset;
    return {
      sum,
      rolled: state.diceHistory.filter((roll) => sumDice(roll.dice) === sum).length,
      expected: (total * countWaysToRoll(sum)) / PAIRS_OF_TWO_DICE,
    };
  });
}

function addProduction(tally: SeatTally, before: GameState, after: GameState): SeatTally {
  const handBefore = requireSeat(before, tally.seat).hand;
  const handAfter = requireSeat(after, tally.seat).hand;
  const gainOf = (resource: Resource) =>
    tally.received[resource] +
    Math.max(0, readCount(handAfter, resource) - readCount(handBefore, resource));
  return {
    ...tally,
    received: {
      wood: gainOf('wood'),
      brick: gainOf('brick'),
      wheat: gainOf('wheat'),
      wool: gainOf('wool'),
      ore: gainOf('ore'),
    },
  };
}

function isActingSeat(record: ActionRecord, seat: SeatIndex): boolean {
  return Reflect.get(record.actor, 'seat') === seat;
}

export function countLosses(
  record: ActionRecord,
  seat: SeatIndex,
): Pick<SeatTally, 'lostToBlocker' | 'lostToDiscard'> {
  const { action } = record;
  const stolen = record.outcome?.stolenCards?.filter((card) => card.victim === seat).length ?? 0;
  const discarded =
    action.type === 'discard' && isActingSeat(record, seat) ? countCards(action.cards) : 0;
  return { lostToBlocker: stolen, lostToDiscard: discarded };
}

export function countTrades(
  record: ActionRecord,
  seat: SeatIndex,
): Pick<SeatTally, 'tradesWithPlayers' | 'tradesWithBank'> {
  const { action } = record;
  const isActor = isActingSeat(record, seat);
  const isTradeOfSeat = action.type === 'confirm-trade' && (isActor || action.partner === seat);
  return {
    tradesWithPlayers: isTradeOfSeat ? 1 : 0,
    tradesWithBank: action.type === 'trade-with-bank' && isActor ? 1 : 0,
  };
}

function tallyRecord(
  tally: SeatTally,
  record: ActionRecord,
  before: GameState,
  after: GameState,
): SeatTally {
  const produced = PRODUCING_ENTRIES.has(record.action.type)
    ? addProduction(tally, before, after)
    : tally;
  const losses = countLosses(record, tally.seat);
  const trades = countTrades(record, tally.seat);
  return {
    ...produced,
    lostToBlocker: produced.lostToBlocker + losses.lostToBlocker,
    lostToDiscard: produced.lostToDiscard + losses.lostToDiscard,
    tradesWithPlayers: produced.tradesWithPlayers + trades.tradesWithPlayers,
    tradesWithBank: produced.tradesWithBank + trades.tradesWithBank,
  };
}

function readTurn(state: GameState): number {
  return state.turn?.number ?? state.diceHistory.length;
}

function listPoints(state: GameState): number[] {
  return state.seats.map((seat) => countVictoryPoints(state, seat.seat));
}

export function listNewMoments(before: GameState, after: GameState): KeyMoment[] {
  const moment = { revision: after.revision, turn: readTurn(after) };
  const road = after.awards.longestRoad;
  const army = after.awards.largestArmy;
  return [
    ...(road !== null && road !== before.awards.longestRoad
      ? [{ ...moment, seat: road, kind: 'longest-road' as const }]
      : []),
    ...(army !== null && army !== before.awards.largestArmy
      ? [{ ...moment, seat: army, kind: 'largest-army' as const }]
      : []),
    ...(after.winner !== null && before.winner === null
      ? [{ ...moment, seat: after.winner, kind: 'victory' as const }]
      : []),
  ];
}

export function isNewSample(before: GameState, after: GameState): boolean {
  return after.diceHistory.length > before.diceHistory.length || after.winner !== before.winner;
}

function step(walk: Walk, record: ActionRecord): Walk {
  const reduced = reduceRecord(walk.state, record);
  if (reduced.kind === 'refused') {
    throw new IllegalStateError(`Record ${record.revision} was refused: ${reduced.refusal}`);
  }
  const before = walk.state;
  const after = reduced.state;
  return {
    state: after,
    tallies: walk.tallies.map((tally) => tallyRecord(tally, record, before, after)),
    pointsOverTime: isNewSample(before, after)
      ? [
          ...walk.pointsOverTime,
          { revision: after.revision, turn: readTurn(after), points: listPoints(after) },
        ]
      : walk.pointsOverTime,
    keyMoments: [...walk.keyMoments, ...listNewMoments(before, after)],
  };
}

function readDurationSeconds(records: readonly ActionRecord[]): number {
  const [first, ...rest] = records;
  if (first === undefined) return 0;
  const last = rest.at(-1) ?? first;
  return Math.round((Date.parse(last.at) - Date.parse(first.at)) / MILLISECONDS_PER_SECOND);
}

function readLongestRoad(state: GameState): AwardHolder | null {
  const seat = state.awards.longestRoad;
  return seat === null ? null : { seat, size: measureLongestRoad(state, seat) };
}

function readLargestArmy(state: GameState): AwardHolder | null {
  const seat = state.awards.largestArmy;
  return seat === null ? null : { seat, size: requireSeat(state, seat).playedKnights };
}

export function computeGameStatistics(
  settings: GameSettings,
  records: readonly ActionRecord[],
): GameStatistics {
  const initial = createInitialState(settings);
  const walked = records.reduce(step, {
    state: initial,
    tallies: initial.seats.map((seat) => emptyTally(seat.seat)),
    pointsOverTime: [],
    keyMoments: [],
  });
  const final = walked.state;
  return {
    rollCount: final.diceHistory.length,
    turnCount: readTurn(final),
    durationSeconds: readDurationSeconds(records),
    winner: final.winner,
    finalPoints: listPoints(final),
    dice: countDice(final),
    tallies: walked.tallies,
    longestRoad: readLongestRoad(final),
    largestArmy: readLargestArmy(final),
    pointsOverTime: walked.pointsOverTime,
    keyMoments: walked.keyMoments,
  };
}
