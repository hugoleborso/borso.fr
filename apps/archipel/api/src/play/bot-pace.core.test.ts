import type { Action, ActionRecord, Actor, ServerEvent } from '@domain/action.types';
import type { GameState, TradeOffer } from '@domain/game-state.types';
import { makeMainPhase, MOMENT } from '@domain/rules/game-fixture.test-utils';
import { makeRushGame } from '@domain/rush/rush-fixture.test-utils';
import { describe, expect, it } from 'vitest';
import {
  BOT_REST_AFTER_ROLL_MILLISECONDS,
  BOT_REST_BETWEEN_TURNS_MILLISECONDS,
  BOT_REST_MILLISECONDS,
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

  it('lets bots that owe the same answer as the bot that just gave it answer at once', () => {
    const answer: Action = { type: 'answer-trade', offer: 1, answer: { kind: 'refuse' } };
    expect(measureRest(offered(), recordOf(BOT, answer, 0, 2))).toBe(0);
    const waits = [
      measureRest(offered(), recordOf(HUMAN, answer, 0, 2)),
      measureRest(offered({ id: 7 }), recordOf(BOT, answer, 0, 2)),
      measureRest(offered({ recipients: [1, 3] }), recordOf(BOT, answer, 0, 2)),
      measureRest(
        offered({ answers: [{ seat: 2, answer: { kind: 'accept' } }] }),
        recordOf(BOT, answer, 0, 2),
      ),
    ];
    expect(waits).toStrictEqual(waits.map(() => BOT_REST_MILLISECONDS));
  });

  it('lets bots discard together on a seven, but not one that owes another decision', () => {
    const discarded = recordOf(BOT, { type: 'discard', cards: { wood: 4 } });
    const discard = { kind: 'discard', count: 4, cause: 'seven' } as const;
    expect(measureRest(owing([{ ...discard, seat: 2 }]), discarded)).toBe(0);
    expect(measureRest(owing([{ ...discard, seat: 3 }]), discarded)).toBe(BOT_REST_MILLISECONDS);
    expect(
      measureRest(owing([{ kind: 'move-blocker', seat: 2, blockers: ['blocker'] }]), discarded),
    ).toBe(BOT_REST_MILLISECONDS);
  });

  it('lets bots pass a build window, or vote a rush round done, together', () => {
    const window: GameState = { ...makeMainPhase(0), phase: 'build-window' };
    expect(measureRest(window, recordOf(BOT, { type: 'pass-build-window' }))).toBe(0);
    expect(measureRest(makeRushGame(), recordOf(BOT, { type: 'vote-done' }))).toBe(0);
    const paused: GameState = { ...makeRushGame(), phase: 'rush-paused' };
    expect(measureRest(paused, recordOf(BOT, { type: 'vote-done' }))).toBe(BOT_REST_MILLISECONDS);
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
