import { describe, expect, it } from 'vitest';
import type { TradeOffer } from '@domain/game-state.types';
import { IllegalStateError } from '@domain/illegal-state.core';
import { makeMainPhase, withHand } from '@domain/rules/game-fixture.test-utils';
import { makeRushGame } from '@domain/rush/rush-fixture.test-utils';
import { buildSeatView } from '@domain/views/seat-view.core';
import { viewOf } from './bot-game.test-utils';
import {
  canVoteDone,
  findOwnDecision,
  hasRolledJustNow,
  listLegalOfType,
  listOffersAwaitingOwnAnswer,
  listOwnOffers,
  readOwnHand,
  readOwnPublicState,
  readOwnSeat,
} from './bot-view.core';

function makeOffer(id: number, from: number, recipients: readonly number[]): TradeOffer {
  return {
    id,
    from,
    give: { wood: 1 },
    receive: { ore: 1 },
    recipients,
    answers: [],
    expiresAt: null,
  };
}

// @FollowsBlueprint test-pure-unit
describe('readOwnSeat', () => {
  it('reads the seat of a seat view and refuses a spectator view, which no bot reads', () => {
    expect(readOwnSeat(viewOf(makeMainPhase(2), 2))).toBe(2);
    const spectator = buildSeatView(makeMainPhase(0), { kind: 'spectator' });
    expect(() => readOwnSeat(spectator)).toThrow(
      new IllegalStateError('A bot reads a seat view only'),
    );
  });
});

describe('readOwnHand', () => {
  it('reads the cards of its own seat and refuses a view without them', () => {
    const view = viewOf(withHand(makeMainPhase(0), 1, { ore: 2 }), 1);
    expect(readOwnHand(view).hand).toEqual({ ore: 2 });
    expect(() => readOwnHand({ ...view, ownHand: null })).toThrow(
      new IllegalStateError('A bot reads a view with its own hand'),
    );
  });
});

describe('readOwnPublicState', () => {
  it('finds its own public row and refuses a view that lacks it', () => {
    const view = viewOf(makeMainPhase(0), 3);
    expect(readOwnPublicState(view).seat).toBe(3);
    expect(() => readOwnPublicState({ ...view, seats: [] })).toThrow(
      new IllegalStateError('No seat 3 in the view'),
    );
  });
});

describe('findOwnDecision', () => {
  it('finds the decision the game waits for from its own seat only', () => {
    const state = {
      ...makeMainPhase(0),
      phase: 'awaiting-decisions' as const,
      pending: [
        { kind: 'discard' as const, seat: 1, count: 4, cause: 'seven' as const },
        { kind: 'discard' as const, seat: 2, count: 5, cause: 'seven' as const },
      ],
    };
    expect(findOwnDecision(viewOf(state, 2))).toEqual({
      kind: 'discard',
      seat: 2,
      count: 5,
      cause: 'seven' as const,
    });
    expect(findOwnDecision(viewOf(state, 0))).toBeUndefined();
  });
});

describe('listLegalOfType', () => {
  it('keeps the listed actions of one type', () => {
    expect(listLegalOfType(viewOf(makeMainPhase(0), 0), 'end-turn')).toEqual([
      { type: 'end-turn' },
    ]);
    expect(listLegalOfType(viewOf(makeMainPhase(0), 1), 'end-turn')).toEqual([]);
  });
});

describe('canVoteDone', () => {
  it('lets a seat vote once in a live rush interval, never in a classic game', () => {
    const rush = makeRushGame();
    expect(canVoteDone(viewOf(rush, 1))).toBe(true);
    const voted = { ...rush, rush: { ...rush.rush, votedDone: [1] } };
    expect(canVoteDone(viewOf(voted, 1))).toBe(false);
    expect(canVoteDone(viewOf({ ...rush, phase: 'rush-paused' }, 1))).toBe(false);
    expect(canVoteDone(viewOf({ ...makeMainPhase(0), phase: 'rush-live' }, 0))).toBe(false);
  });
});

describe('listOffersAwaitingOwnAnswer', () => {
  it('lists the offers made to its seat that it has not answered', () => {
    const answered: TradeOffer = {
      ...makeOffer(2, 0, [1]),
      answers: [{ seat: 1, answer: { kind: 'refuse' } }],
    };
    const state = {
      ...makeMainPhase(0),
      trades: [makeOffer(1, 0, [1, 2]), answered, makeOffer(3, 0, [2])],
    };
    expect(listOffersAwaitingOwnAnswer(viewOf(state, 1)).map((offer) => offer.id)).toEqual([1]);
  });
});

describe('listOwnOffers', () => {
  it('lists the offers its own seat made', () => {
    const state = { ...makeMainPhase(0), trades: [makeOffer(1, 0, [1]), makeOffer(2, 1, [0])] };
    expect(listOwnOffers(viewOf(state, 1)).map((offer) => offer.id)).toEqual([2]);
  });
});

describe('hasRolledJustNow', () => {
  it('is true only while the last record is the roll', () => {
    const main = makeMainPhase(0);
    expect(hasRolledJustNow(viewOf(main, 0))).toBe(false);
    const rolled = {
      ...main,
      revision: 5,
      diceHistory: [{ revision: 5, dice: [3, 4] as const, eventDie: null, roller: 0 }],
    };
    expect(hasRolledJustNow(viewOf(rolled, 0))).toBe(true);
    expect(hasRolledJustNow(viewOf({ ...rolled, revision: 6 }, 0))).toBe(false);
  });
});
