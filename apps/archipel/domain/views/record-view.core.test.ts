import { describe, expect, it } from 'vitest';
import type { ActionRecord } from '../action.types';
import { makeMainPhase, makeRecord } from '../rules/game-fixture.test-utils';
import { buildLogView, buildRecordView, measureRecordedSeconds } from './record-view.core';

const STATE = makeMainPhase(0);

const ROLL = makeRecord(
  STATE,
  { kind: 'seat', seat: 0 },
  { type: 'roll' },
  { dice: [3, 4], eventDie: 'trade' },
);
const BUY = makeRecord(
  STATE,
  { kind: 'bot', seat: 2 },
  { type: 'buy-development-card' },
  { developmentCard: 'monopoly' },
);
const STEAL = makeRecord(
  STATE,
  { kind: 'seat', seat: 0 },
  { type: 'steal', victim: 1 },
  { stolenCards: [{ victim: 1, card: 'ore' }] },
);
const SPY: ActionRecord = makeRecord(
  STATE,
  { kind: 'seat', seat: 3 },
  { type: 'play-progress-card', card: { kind: 'spy', victim: 1 } },
  {
    stolenCards: [
      { victim: 1, card: 'wool' },
      { victim: 2, card: 'coin' },
    ],
    progressCards: [
      { seat: 1, card: 'spy' },
      { seat: 3, card: 'sabotage' },
    ],
  },
);
const START = makeRecord(
  STATE,
  { kind: 'clock' },
  { type: 'game-started', roster: [] },
  { firstSeat: 2 },
);
const CLOCK_STEAL = makeRecord(
  STATE,
  { kind: 'clock' },
  { type: 'seat-resumed', seat: 1 },
  { stolenCards: [{ victim: 1, card: 'ore' }] },
);
const END = makeRecord(STATE, { kind: 'seat', seat: 0 }, { type: 'end-turn' });

// @FollowsBlueprint test-pure-unit
describe('buildRecordView', () => {
  it('shows every reader the dice, the event die, the first seat and a record without a draw', () => {
    for (const viewer of [{ kind: 'spectator' }, { kind: 'seat', seat: 3 }] as const) {
      expect(buildRecordView(ROLL, viewer)).toStrictEqual(ROLL);
      expect(buildRecordView(START, viewer)).toStrictEqual(START);
      expect(buildRecordView(END, viewer)).toBe(END);
    }
  });

  it('shows a drawn development card to its buyer only', () => {
    expect(buildRecordView(BUY, { kind: 'seat', seat: 2 })).toStrictEqual(BUY);
    expect(buildRecordView(BUY, { kind: 'seat', seat: 1 })).toStrictEqual({ ...BUY, outcome: {} });
    expect(buildRecordView(BUY, { kind: 'spectator' })).toStrictEqual({ ...BUY, outcome: {} });
  });

  it('shows a stolen card to the thief and the victim only', () => {
    expect(buildRecordView(STEAL, { kind: 'seat', seat: 0 })).toStrictEqual(STEAL);
    expect(buildRecordView(STEAL, { kind: 'seat', seat: 1 })).toStrictEqual(STEAL);
    expect(buildRecordView(STEAL, { kind: 'seat', seat: 2 })).toStrictEqual({
      ...STEAL,
      outcome: { stolenCards: [] },
    });
    expect(buildRecordView(STEAL, { kind: 'spectator' })).toStrictEqual({
      ...STEAL,
      outcome: { stolenCards: [] },
    });
  });

  it('shows each victim its own loss and each seat its own progress card draw', () => {
    expect(buildRecordView(SPY, { kind: 'seat', seat: 1 }).outcome).toStrictEqual({
      stolenCards: [{ victim: 1, card: 'wool' }],
      progressCards: [{ seat: 1, card: 'spy' }],
    });
    expect(buildRecordView(SPY, { kind: 'seat', seat: 3 }).outcome).toStrictEqual({
      stolenCards: [
        { victim: 1, card: 'wool' },
        { victim: 2, card: 'coin' },
      ],
      progressCards: [{ seat: 3, card: 'sabotage' }],
    });
  });

  it('shows a spectator no private draw even on a record the clock wrote', () => {
    expect(buildRecordView(CLOCK_STEAL, { kind: 'spectator' }).outcome).toStrictEqual({
      stolenCards: [],
    });
  });

  it('shows the cards a seat chose to give, take or put back to that seat only', () => {
    const answers: readonly ActionRecord['action'][] = [
      { type: 'give-cards', cards: { ore: 2 } },
      { type: 'take-cards', cards: { wood: 1 } },
      { type: 'give-commodity', commodity: 'coin' },
      { type: 'take-progress-card', card: 'spy' },
      { type: 'discard-progress-card', card: 'sabotage' },
    ];
    const records = answers.map((action) => makeRecord(STATE, { kind: 'seat', seat: 1 }, action));
    expect(records.map((record) => buildRecordView(record, { kind: 'seat', seat: 1 }))).toEqual(
      records,
    );
    expect(
      records.map((record) => buildRecordView(record, { kind: 'seat', seat: 2 }).action),
    ).toEqual([
      { type: 'give-cards', cards: {} },
      { type: 'take-cards', cards: {} },
      { type: 'give-commodity', commodity: null },
      { type: 'take-progress-card', card: null },
      { type: 'discard-progress-card', card: null },
    ]);
    const clock = makeRecord(STATE, { kind: 'clock' }, { type: 'give-cards', cards: { ore: 1 } });
    expect(buildRecordView(clock, { kind: 'spectator' }).action).toEqual({
      type: 'give-cards',
      cards: {},
    });
    expect(buildRecordView(records[0] ?? clock, { kind: 'replay' })).toBe(records[0]);
  });

  it('shows the replay reader of a finished game every draw', () => {
    expect(buildRecordView(SPY, { kind: 'replay' })).toBe(SPY);
  });
});

describe('buildLogView', () => {
  it('hides each record of a log for one reader, in order', () => {
    expect(buildLogView([ROLL, BUY, STEAL], { kind: 'seat', seat: 1 })).toStrictEqual([
      ROLL,
      { ...BUY, outcome: {} },
      STEAL,
    ]);
  });
});

describe('measureRecordedSeconds', () => {
  it('measures a game from its first record to its last, so the end screen and the statistics agree', () => {
    expect(
      measureRecordedSeconds([
        { at: '2026-12-20T21:10:00.000Z' },
        { at: '2026-12-20T21:30:00.000Z' },
        { at: '2026-12-20T21:52:20.400Z' },
      ]),
    ).toBe(2540);
    expect(measureRecordedSeconds([{ at: '2026-12-20T21:10:00.000Z' }])).toBe(0);
    expect(measureRecordedSeconds([])).toBe(0);
  });
});
