import type { Action, ActionRecord, Actor, ServerEvent } from '@domain/action.types';
import type { GameState, TradeOffer } from '@domain/game-state.types';
import { makeMainPhase, MOMENT } from '@domain/rules/game-fixture.test-utils';
import { makeRushGame } from '@domain/rush/rush-fixture.test-utils';
import { describe, expect, it } from 'vitest';
import {
  BOT_REST_AFTER_ROLL_MILLISECONDS,
  BOT_REST_BETWEEN_TURNS_MILLISECONDS,
  BOT_REST_MILLISECONDS,
  didPlayersSeeTheLastMove,
  selectBotMoment,
  sortByOldestMove,
} from './bot-pace.core';

const HUMAN: Actor = { kind: 'seat', seat: 0 };
const BOT: Actor = { kind: 'bot', seat: 1 };
const CLOCK: Actor = { kind: 'clock' };
const ROAD: Action = { type: 'place-road', edge: 0 };

function shift(milliseconds: number): string {
  return new Date(Date.parse(MOMENT) + milliseconds).toISOString();
}

function recordOf(
  actor: Actor,
  action: Action | ServerEvent,
  after = 0,
  revision = 1,
): ActionRecord {
  return { revision, actor, action, outcome: null, at: shift(after), revisionSeen: 0 };
}

function measureRest(state: GameState, record: ActionRecord, seat = 2): number {
  return Date.parse(selectBotMoment(state, [record], seat) ?? '') - Date.parse(record.at);
}

function makeOffer(change: Partial<TradeOffer> = {}): TradeOffer {
  return {
    id: 1,
    from: 0,
    give: { wood: 1 },
    receive: { ore: 1 },
    recipients: [1, 2],
    answers: [{ seat: 1, answer: { kind: 'refuse' } }],
    expiresAt: null,
    ...change,
  };
}

function offered(change: Partial<TradeOffer> = {}): GameState {
  return { ...makeMainPhase(0), trades: [makeOffer(change)] };
}

function owing(pending: GameState['pending']): GameState {
  return { ...makeMainPhase(0), phase: 'awaiting-decisions', pending };
}

// @FollowsBlueprint test-pure-unit
describe('selectBotMoment', () => {
  it('rests after the last move, whoever made it, longer after a roll and between two turns', () => {
    const main = makeMainPhase(1);
    const newTurn: GameState = { ...main, phase: 'roll' };
    const window: GameState = { ...main, phase: 'build-window' };
    expect([
      measureRest(main, recordOf(BOT, ROAD)),
      measureRest(main, recordOf(HUMAN, ROAD)),
      measureRest(newTurn, recordOf(HUMAN, ROAD)),
      measureRest(window, recordOf(HUMAN, { type: 'end-turn' })),
    ]).toStrictEqual(Array.from({ length: 4 }, () => BOT_REST_MILLISECONDS));
    expect([
      measureRest(main, recordOf(BOT, { type: 'roll' })),
      measureRest(makeRushGame(), recordOf(CLOCK, { type: 'rush-rolled', interval: 2 })),
    ]).toStrictEqual([BOT_REST_AFTER_ROLL_MILLISECONDS, BOT_REST_AFTER_ROLL_MILLISECONDS]);
    expect(
      [
        recordOf(HUMAN, { type: 'end-turn' }),
        recordOf(BOT, { type: 'pass-build-window' }),
        recordOf(CLOCK, { type: 'build-window-closed', seat: 0 }),
      ].map((record) => measureRest(newTurn, record)),
    ).toStrictEqual(Array.from({ length: 3 }, () => BOT_REST_BETWEEN_TURNS_MILLISECONDS));
    expect(selectBotMoment(main, [], 1)).toBeNull();
  });

  it('counts the rest of a live rush from the last bot move or roll, so a fast player never starves the bots', () => {
    const rush = makeRushGame();
    const played = [recordOf(BOT, ROAD), recordOf(HUMAN, ROAD, 700), recordOf(HUMAN, ROAD, 1400)];
    expect(selectBotMoment(rush, played, 2)).toBe(shift(BOT_REST_MILLISECONDS));
    expect(selectBotMoment({ ...rush, phase: 'rush-paused' }, played, 2)).toBe(
      shift(1400 + BOT_REST_MILLISECONDS),
    );
    expect(selectBotMoment(rush, played.slice(1), 2)).toBe(shift(1400 + BOT_REST_MILLISECONDS));
  });

  it('ignores a seat taken back, which moves nothing on the board', () => {
    const resumed: ServerEvent = { type: 'seat-resumed', seat: 0 };
    const newTurn: GameState = { ...makeMainPhase(1), phase: 'roll' };
    const turnEnded = [recordOf(BOT, { type: 'end-turn' }), recordOf(CLOCK, resumed)];
    expect(selectBotMoment(newTurn, turnEnded, 2)).toBe(shift(BOT_REST_BETWEEN_TURNS_MILLISECONDS));
    const rushed = [recordOf(BOT, ROAD), recordOf(CLOCK, resumed, 1000)];
    expect(selectBotMoment(makeRushGame(), rushed, 2)).toBe(shift(BOT_REST_MILLISECONDS));
    const entry: Action = { type: 'discard', cards: { wood: 4 } };
    const owed = owing([{ kind: 'discard', seat: 2, count: 4, cause: 'seven' }]);
    const discarded = [recordOf(BOT, entry), recordOf(CLOCK, resumed)];
    expect(didPlayersSeeTheLastMove(owed, discarded, 2, entry, shift(0))).toBe(true);
  });

  it('still rests before answering an offer a player just made in a rush', () => {
    const offerTrade: Action = {
      type: 'offer-trade',
      give: { wood: 1 },
      receive: { ore: 1 },
      recipients: [2],
    };
    const rush: GameState = {
      ...makeRushGame(),
      trades: [makeOffer({ id: 2, recipients: [2], answers: [] })],
    };
    const played = [recordOf(BOT, ROAD), recordOf(HUMAN, offerTrade, 60_000, 2)];
    expect(selectBotMoment(rush, played, 2)).toBe(shift(60_000 + BOT_REST_MILLISECONDS));
    expect(selectBotMoment(rush, played, 3)).toBe(shift(BOT_REST_MILLISECONDS));
  });
});

interface Attempt {
  readonly state: GameState;
  readonly last: ActionRecord;
  readonly entry: ActionRecord['action'];
  readonly after?: number;
}

function isWritten({ state, last, entry, after = 0 }: Attempt): boolean {
  return didPlayersSeeTheLastMove(state, [last], 2, entry, shift(after));
}

describe('didPlayersSeeTheLastMove', () => {
  const refusal: Action = { type: 'answer-trade', offer: 1, answer: { kind: 'refuse' } };

  it('is true for a bot once the last move has rested, to the millisecond, and never with no move to see', () => {
    const state = makeMainPhase(2);
    const last = recordOf(BOT, ROAD);
    expect(isWritten({ state, last, entry: ROAD, after: BOT_REST_MILLISECONDS - 1 })).toBe(false);
    expect(isWritten({ state, last, entry: ROAD, after: BOT_REST_MILLISECONDS })).toBe(true);
    expect(didPlayersSeeTheLastMove(state, [], 2, ROAD, shift(60_000))).toBe(false);
  });

  it('lets bots that owe the same answer as the bot that just gave it answer at once', () => {
    const last = recordOf(BOT, refusal, 0, 2);
    expect(isWritten({ state: offered(), last, entry: refusal })).toBe(true);
    const held: Attempt[] = [
      { state: offered(), last: recordOf(HUMAN, refusal, 0, 2), entry: refusal },
      { state: offered({ id: 7 }), last, entry: refusal },
      { state: offered({ recipients: [1, 3] }), last, entry: refusal },
      {
        state: offered({ answers: [{ seat: 2, answer: { kind: 'accept' } }] }),
        last,
        entry: refusal,
      },
      { state: offered(), last, entry: { ...refusal, offer: 7 } },
      { state: offered(), last, entry: ROAD },
    ];
    expect(held.map(isWritten)).toStrictEqual(held.map(() => false));
  });

  it('lets bots discard together on a seven, but not one that owes another decision', () => {
    const entry: Action = { type: 'discard', cards: { wood: 4 } };
    const last = recordOf(BOT, entry);
    const discard = { kind: 'discard', count: 4, cause: 'seven' } as const;
    expect(isWritten({ state: owing([{ ...discard, seat: 2 }]), last, entry })).toBe(true);
    expect(isWritten({ state: owing([{ ...discard, seat: 3 }]), last, entry })).toBe(false);
    const blocking = owing([{ kind: 'move-blocker', seat: 2, blockers: ['blocker'] }]);
    expect(isWritten({ state: blocking, last, entry })).toBe(false);
  });

  it('never lets two bots move the blocker, or choose a victim, together', () => {
    const blocker: Action = { type: 'move-blocker', blocker: 'blocker', tile: 0 };
    const steal: Action = { type: 'steal', victim: 0 };
    const moving = owing([{ kind: 'move-blocker', seat: 2, blockers: ['blocker'] }]);
    const stealing = owing([{ kind: 'steal', seat: 2, victims: [0, 1] }]);
    expect(isWritten({ state: moving, last: recordOf(BOT, blocker), entry: blocker })).toBe(false);
    expect(isWritten({ state: stealing, last: recordOf(BOT, steal), entry: steal })).toBe(false);
  });

  it('lets bots pass a build window, or vote a rush round done, together, but not build in it', () => {
    const window: GameState = { ...makeMainPhase(0), phase: 'build-window' };
    const pass: Action = { type: 'pass-build-window' };
    const vote: Action = { type: 'vote-done' };
    const rush = makeRushGame();
    const paused: GameState = { ...rush, phase: 'rush-paused' };
    expect([
      isWritten({ state: window, last: recordOf(BOT, pass), entry: pass }),
      isWritten({ state: rush, last: recordOf(BOT, vote), entry: vote }),
    ]).toStrictEqual([true, true]);
    expect([
      isWritten({ state: window, last: recordOf(BOT, pass), entry: ROAD }),
      isWritten({ state: rush, last: recordOf(BOT, vote), entry: ROAD }),
      isWritten({ state: { ...window, phase: 'main' }, last: recordOf(BOT, pass), entry: pass }),
      isWritten({ state: paused, last: recordOf(BOT, vote), entry: vote }),
    ]).toStrictEqual([false, false, false, false]);
  });

  it('lets a bot close its offer the moment it expires, and play nothing else with it', () => {
    const closing: Action[] = [
      { type: 'confirm-trade', offer: 1, partner: 1 },
      { type: 'withdraw-trade', offer: 1 },
    ];
    const last = recordOf(HUMAN, refusal, 0, 2);
    const isWrittenAtExpiry = (expiresAt: string | null, entry: Action): boolean =>
      isWritten({ state: offered({ expiresAt }), last, entry });
    expect(closing.map((entry) => isWrittenAtExpiry(MOMENT, entry))).toStrictEqual([true, true]);
    expect(closing.map((entry) => isWrittenAtExpiry(shift(1), entry))).toStrictEqual([
      false,
      false,
    ]);
    expect(closing.map((entry) => isWrittenAtExpiry(null, entry))).toStrictEqual([false, false]);
    expect(isWrittenAtExpiry(MOMENT, { type: 'withdraw-trade', offer: 7 })).toBe(false);
    expect(isWrittenAtExpiry(MOMENT, ROAD)).toBe(false);
    expect(isWrittenAtExpiry(MOMENT, refusal)).toBe(false);
  });

  it('lets the server make a steal with one victim at once, and no other move beside it', () => {
    const last = recordOf(BOT, { type: 'move-blocker', blocker: 'blocker', tile: 0 });
    const steal: Action = { type: 'steal', victim: 0 };
    const forced = owing([{ kind: 'steal', seat: 2, victims: [0] }]);
    const chosen = owing([{ kind: 'steal', seat: 2, victims: [0, 1] }]);
    expect(isWritten({ state: forced, last, entry: steal })).toBe(true);
    expect(isWritten({ state: chosen, last, entry: steal })).toBe(false);
    expect(isWritten({ state: forced, last, entry: ROAD })).toBe(false);
  });
});

describe('sortByOldestMove', () => {
  it('puts the bot that moved least recently first, and one that never moved before it', () => {
    const played = [
      recordOf({ kind: 'bot', seat: 2 }, ROAD),
      recordOf(BOT, ROAD),
      recordOf({ kind: 'seat', seat: 2 }, ROAD),
      recordOf(CLOCK, { type: 'rush-rolled', interval: 1 }),
    ];
    expect(sortByOldestMove([1, 2, 3], played)).toStrictEqual([3, 2, 1]);
  });
});
