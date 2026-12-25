import type { ActionRecord } from '@domain/action.types';
import { RESOURCES } from '@domain/board/board.types';
import type { GameState } from '@domain/game-state.types';
import { reduceAll, reduceRecord } from '@domain/reduce.core';
import { readCount } from '@domain/rules/hand.core';
import { createInitialState } from '@domain/rules/initial-state.core';
import { countVictoryPoints } from '@domain/rules/victory.core';
import { describe, expect, it } from 'vitest';
import { type BotGame, makeBotSettings, playBotGameShowing } from '../bots/bot-game.test-utils';
import {
  computeGameStatistics,
  countDice,
  countLosses,
  countTrades,
  countWaysToRoll,
  isNewSample,
  listNewMoments,
} from './game-statistics.core';

function countHeldAwards({ final }: BotGame): number {
  return Object.values(final.awards).filter((holder) => holder !== null).length;
}

function hasEverHeldAnAward({ initial, records }: BotGame): boolean {
  let state = initial;
  return records.some((record) => {
    state = reduceAll(state, [record]);
    return state.awards.longestRoad !== null || state.awards.largestArmy !== null;
  });
}

function hasPlayed(game: BotGame, type: ActionRecord['action']['type']): boolean {
  return game.records.some(({ action }) => action.type === type);
}

const SETTINGS = makeBotSettings({ seatCount: 3, pointTarget: 6 });
const GAME = playBotGameShowing(
  {
    settings: SETTINGS,
    profiles: [{ level: 'casual', style: 'builder' }],
    seed: 1,
    recordBudget: 2000,
  },
  (game) => !hasEverHeldAnAward(game) && hasPlayed(game, 'trade-with-bank'),
);

const LONG_SETTINGS = makeBotSettings({ seatCount: 4, pointTarget: 10 });
const LONG_GAME = playBotGameShowing(
  {
    settings: LONG_SETTINGS,
    profiles: [
      { level: 'casual', style: 'merchant' },
      { level: 'casual', style: 'builder' },
    ],
    seed: 9,
    recordBudget: 4000,
  },
  (game) => countHeldAwards(game) === 2 && hasPlayed(game, 'discard'),
);

function readShortStatistics() {
  return computeGameStatistics(SETTINGS, GAME.records);
}

function readLongStatistics() {
  return computeGameStatistics(LONG_SETTINGS, LONG_GAME.records);
}

function countRolledGains(settings: typeof SETTINGS, records: readonly ActionRecord[]): number {
  return records.reduce(
    (walk, record) => {
      const reduced = reduceRecord(walk.state, record);
      if (reduced.kind === 'refused') throw new Error('a bot game is legal');
      const isRoll = record.action.type === 'roll' || record.action.type === 'rush-rolled';
      const gained = reduced.state.seats.flatMap((seat, index) =>
        RESOURCES.map((resource) =>
          Math.max(
            0,
            readCount(seat.hand, resource) -
              readCount(walk.state.seats[index]?.hand ?? {}, resource),
          ),
        ),
      );
      const total = gained.reduce((sum, count) => sum + count, 0);
      return { state: reduced.state, total: walk.total + (isRoll ? total : 0) };
    },
    { state: createInitialState(settings), total: 0 },
  ).total;
}

function withAwards(state: GameState, awards: GameState['awards']): GameState {
  return { ...state, awards };
}

function moveRecordTime(
  records: readonly ActionRecord[],
  index: number,
  moment: string,
): ActionRecord[] {
  return records.map((record, position) =>
    position === index ? { ...record, at: moment } : record,
  );
}

// @FollowsBlueprint test-pure-unit
describe('the statistics of a finished game', () => {
  it('weighs each dice sum by the number of pairs that roll it', () => {
    expect([2, 3, 6, 7, 8, 12].map(countWaysToRoll)).toStrictEqual([1, 2, 5, 6, 5, 1]);
  });

  it('counts every roll of the log once, against the expected share of each sum', () => {
    const counted = readShortStatistics().dice.reduce((total, entry) => total + entry.rolled, 0);
    expect(counted).toBe(readShortStatistics().rollCount);
    expect(readShortStatistics().rollCount).toBe(GAME.final.diceHistory.length);
    expect(readShortStatistics().dice.map((entry) => entry.sum)).toStrictEqual([
      2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
    const seven = readShortStatistics().dice.find((entry) => entry.sum === 7);
    expect(seven?.expected).toBeCloseTo((readShortStatistics().rollCount * 6) / 36);
  });

  it('expects nothing of a game nobody rolled in', () => {
    expect(countDice(createInitialState(SETTINGS)).every((entry) => entry.expected === 0)).toBe(
      true,
    );
  });

  it('reads the winner and the points from the state the reducer folds out of the log', () => {
    const final = reduceAll(createInitialState(SETTINGS), GAME.records);
    expect(readShortStatistics().winner).toBe(final.winner);
    expect(readShortStatistics().winner).not.toBeNull();
    expect(readShortStatistics().finalPoints).toStrictEqual(
      final.seats.map((seat) => countVictoryPoints(final, seat.seat)),
    );
  });

  it('ends the points over time on the final points and the victory as the last key moment', () => {
    expect(readShortStatistics().pointsOverTime.at(-1)?.points).toStrictEqual(
      readShortStatistics().finalPoints,
    );
    expect(readShortStatistics().keyMoments.at(-1)).toMatchObject({
      kind: 'victory',
      seat: readShortStatistics().winner,
      revision: GAME.final.revision,
    });
  });

  it('marks only the victory as a key moment of a game where nobody took an award', () => {
    expect(readShortStatistics().keyMoments).toStrictEqual([
      {
        revision: GAME.final.revision,
        turn: GAME.final.turn?.number,
        seat: GAME.final.winner,
        kind: 'victory',
      },
    ]);
  });

  it('counts the turns the game reached, and none before the first turn', () => {
    expect(readShortStatistics().turnCount).toBe(GAME.final.turn?.number);
    expect(computeGameStatistics(SETTINGS, []).turnCount).toBe(0);
  });

  it('samples the points once per roll and once more at the victory', () => {
    expect(readShortStatistics().pointsOverTime).toHaveLength(readShortStatistics().rollCount + 1);
  });

  it('samples the points after each roll, in the order the log was played', () => {
    const revisions = readShortStatistics().pointsOverTime.map((moment) => moment.revision);
    expect(revisions).toStrictEqual(revisions.toSorted((left, right) => left - right));
    expect(readShortStatistics().pointsOverTime.length).toBeGreaterThanOrEqual(
      readShortStatistics().rollCount,
    );
  });

  it('counts the resources each seat received from rolls, and only from rolls', () => {
    const received = readShortStatistics().tallies.reduce(
      (total, tally) =>
        total + Object.values(tally.received).reduce((sum, count) => sum + count, 0),
      0,
    );
    expect(received).toBeGreaterThan(0);
    expect(received).toBe(countRolledGains(SETTINGS, GAME.records));
    expect(readShortStatistics().tallies.map((tally) => tally.seat)).toStrictEqual([0, 1, 2]);
  });

  it('names no award holder when nobody took an award', () => {
    expect(GAME.final.awards).toStrictEqual({ longestRoad: null, largestArmy: null });
    expect([readShortStatistics().longestRoad, readShortStatistics().largestArmy]).toStrictEqual([
      null,
      null,
    ]);
  });

  it('marks each award changing hands as a key moment, in the order it happened', () => {
    const kinds = readLongStatistics().keyMoments.map((moment) => moment.kind);
    expect(kinds).toContain('longest-road');
    expect(kinds).toContain('largest-army');
    expect(kinds.at(-1)).toBe('victory');
  });

  it('names the award holders with the size of their road and army', () => {
    const { longestRoad, largestArmy } = readLongStatistics();
    expect(longestRoad?.seat).toBe(LONG_GAME.final.awards.longestRoad);
    expect(largestArmy?.seat).toBe(LONG_GAME.final.awards.largestArmy);
    expect(longestRoad?.size).toBeGreaterThanOrEqual(5);
    expect(largestArmy?.size).toBeGreaterThanOrEqual(3);
  });

  it('measures the duration between the first and the last record', () => {
    const records = moveRecordTime(
      GAME.records,
      GAME.records.length - 1,
      '2026-12-20T10:42:00.000Z',
    );
    expect(computeGameStatistics(SETTINGS, records).durationSeconds).toBe(42 * 60);
    expect(computeGameStatistics(SETTINGS, []).durationSeconds).toBe(0);
    expect(computeGameStatistics(SETTINGS, GAME.records.slice(0, 1)).durationSeconds).toBe(0);
  });

  it('refuses a log the reducer refuses, because statistics never invent a game', () => {
    const [start] = GAME.records;
    if (start === undefined) throw new Error('a bot game starts with a record');
    expect(() => computeGameStatistics(SETTINGS, [start, start])).toThrow(/cannot follow/u);
    const endTurnTooEarly: ActionRecord = {
      ...start,
      revision: 2,
      actor: { kind: 'seat', seat: 0 },
      action: { type: 'end-turn' },
      outcome: null,
    };
    expect(() => computeGameStatistics(SETTINGS, [start, endTurnTooEarly])).toThrow(/refused/u);
  });
});

describe('the losses and trades a seat tallies', () => {
  const start = GAME.records[0];
  if (start === undefined) throw new Error('a bot game starts with a record');

  it('adds every stolen card to its victim and every discarded card to the discarding seat', () => {
    const stolen = LONG_GAME.records.flatMap((record) =>
      record.action.type === 'steal' ? (record.outcome?.stolenCards ?? []) : [],
    );
    const lost = readLongStatistics().tallies.reduce(
      (total, tally) => total + tally.lostToBlocker,
      0,
    );
    expect(lost).toBe(stolen.length);
    const discarded = LONG_GAME.records.reduce(
      (total, record) =>
        record.action.type === 'discard'
          ? total + Object.values(record.action.cards).reduce((sum, count) => sum + count, 0)
          : total,
      0,
    );
    expect(discarded).toBeGreaterThan(0);
    expect(
      readLongStatistics().tallies.reduce((total, tally) => total + tally.lostToDiscard, 0),
    ).toBe(discarded);
  });

  it('counts no stolen card for a steal whose outcome names none', () => {
    const steal: ActionRecord = {
      ...start,
      actor: { kind: 'seat', seat: 0 },
      action: { type: 'steal', victim: 1 },
      outcome: null,
    };
    expect(countLosses(steal, 1)).toStrictEqual({ lostToBlocker: 0, lostToDiscard: 0 });
    expect(countLosses({ ...steal, outcome: {} }, 1)).toStrictEqual({
      lostToBlocker: 0,
      lostToDiscard: 0,
    });
  });

  it('counts a player trade for both partners and a bank trade for its trader', () => {
    const players = GAME.records.filter((record) => record.action.type === 'confirm-trade').length;
    const bank = GAME.records.filter((record) => record.action.type === 'trade-with-bank').length;
    expect(
      readShortStatistics().tallies.reduce((total, tally) => total + tally.tradesWithPlayers, 0),
    ).toBe(players * 2);
    expect(
      readShortStatistics().tallies.reduce((total, tally) => total + tally.tradesWithBank, 0),
    ).toBe(bank);
  });
});

describe('the moments a step of the log adds', () => {
  it('marks an award only when it reaches a new holder', () => {
    const base = createInitialState(SETTINGS);
    const nobody = withAwards(base, { longestRoad: null, largestArmy: null });
    const both = withAwards(base, { longestRoad: 1, largestArmy: 2 });
    expect(listNewMoments(nobody, both).map((moment) => [moment.kind, moment.seat])).toStrictEqual([
      ['longest-road', 1],
      ['largest-army', 2],
    ]);
    expect(listNewMoments(both, both)).toStrictEqual([]);
    expect(listNewMoments(both, nobody)).toStrictEqual([]);
    expect(listNewMoments(nobody, nobody)).toStrictEqual([]);
  });

  it('marks the victory only on the step that names the winner', () => {
    const base = createInitialState(SETTINGS);
    const won: GameState = { ...base, winner: 1 };
    expect(listNewMoments(base, won)).toStrictEqual([
      { revision: base.revision, turn: 0, seat: 1, kind: 'victory' },
    ]);
    expect(listNewMoments(won, won)).toStrictEqual([]);
    expect(listNewMoments(base, base)).toStrictEqual([]);
  });

  it('samples the points after a roll or a victory, and after nothing else', () => {
    const base = createInitialState(SETTINGS);
    const rolled: GameState = { ...base, diceHistory: GAME.final.diceHistory.slice(0, 1) };
    expect(isNewSample(base, rolled)).toBe(true);
    expect(isNewSample(base, { ...base, winner: 0 })).toBe(true);
    expect(isNewSample(base, base)).toBe(false);
    expect(isNewSample(rolled, rolled)).toBe(false);
  });
});

describe('the trades a single record counts', () => {
  const start = GAME.records[0];
  if (start === undefined) throw new Error('a bot game starts with a record');

  it('counts a player trade for its proposer and its partner only', () => {
    const trade: ActionRecord = {
      ...start,
      actor: { kind: 'seat', seat: 0 },
      action: { type: 'confirm-trade', offer: 1, partner: 2 },
      outcome: null,
    };
    expect([0, 1, 2].map((seat) => countTrades(trade, seat).tradesWithPlayers)).toStrictEqual([
      1, 0, 1,
    ]);
    expect([0, 1, 2].map((seat) => countTrades(trade, seat).tradesWithBank)).toStrictEqual([
      0, 0, 0,
    ]);
  });

  it('counts a bank trade for its trader only, and nothing for the clock', () => {
    const bank = GAME.records.find((record) => record.action.type === 'trade-with-bank');
    if (bank === undefined) throw new Error('the bot game trades with the bank');
    const trader = Reflect.get(bank.actor, 'seat');
    expect([0, 1, 2].map((seat) => countTrades(bank, seat).tradesWithBank)).toStrictEqual(
      [0, 1, 2].map((seat) => (seat === trader ? 1 : 0)),
    );
    expect(countTrades({ ...bank, actor: { kind: 'clock' } }, trader)).toStrictEqual({
      tradesWithPlayers: 0,
      tradesWithBank: 0,
    });
  });
});
