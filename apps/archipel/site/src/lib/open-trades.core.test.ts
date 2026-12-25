import type { TradeOffer } from '@domain/game-state.types';
import { describe, expect, it } from 'vitest';
import { makeFixtureView } from './game-cache.test-utils';
import { isDraftOutdated, readEditedTerms, showOpenTrades } from './open-trades.core';
import { EMPTY_DRAFT } from './trade-draft.core';

const OWN: TradeOffer = {
  id: 1,
  from: 0,
  give: { wood: 1 },
  receive: { ore: 1 },
  recipients: [1],
  answers: [],
  expiresAt: null,
};
const INCOMING: TradeOffer = { ...OWN, id: 2, from: 1, recipients: [0] };
const DRAFT = { give: { wood: 2 }, receive: {} };
const IDLE = { isPending: false, variables: undefined };

function listShown(...[sent, draft]: [Parameters<typeof showOpenTrades>[1], typeof EMPTY_DRAFT]) {
  const view = makeFixtureView({ trades: [OWN, INCOMING] });
  return showOpenTrades(view, sent, draft).trades.map((offer) => offer.id);
}

function answering(kind: 'accept' | 'refuse', isPending = true) {
  const action = { type: 'answer-trade', offer: 2, answer: { kind } } as const;
  return { isPending, variables: { action, revisionSeen: 1 } };
}

// @FollowsBlueprint test-pure-unit
describe('showOpenTrades', () => {
  it('hides an offer from the press that refuses it, and only that one', () => {
    expect(listShown(IDLE, EMPTY_DRAFT)).toEqual([1, 2]);
    expect(listShown(answering('refuse'), EMPTY_DRAFT)).toEqual([1]);
    expect(listShown(answering('refuse', false), EMPTY_DRAFT)).toEqual([1, 2]);
    expect(listShown(answering('accept'), EMPTY_DRAFT)).toEqual([1, 2]);
    expect(listShown({ isPending: true, variables: undefined }, EMPTY_DRAFT)).toEqual([1, 2]);
    const ending = { action: { type: 'end-turn' }, revisionSeen: 1 } as const;
    expect(listShown({ isPending: true, variables: ending }, EMPTY_DRAFT)).toEqual([1, 2]);
  });

  it('hides the own offer while its terms are being changed', () => {
    expect(listShown(IDLE, DRAFT)).toEqual([2]);
  });
});

describe('readEditedTerms', () => {
  it('starts from the open offer, then keeps the draft under way', () => {
    expect(readEditedTerms(OWN, EMPTY_DRAFT)).toEqual({ give: { wood: 1 }, receive: { ore: 1 } });
    expect(readEditedTerms(OWN, DRAFT)).toBe(DRAFT);
    expect(readEditedTerms(null, EMPTY_DRAFT)).toBe(EMPTY_DRAFT);
  });
});

describe('isDraftOutdated', () => {
  const elsewhere = {
    phase: 'main',
    setup: null,
    turn: { seat: 1, number: 3, hasRolled: true, buildWindow: null },
  } as const;

  it('drops a counter-offer whose offer is gone, and nothing else', () => {
    const gone = makeFixtureView({ ...elsewhere, trades: [] });
    expect(isDraftOutdated(gone, DRAFT)).toBe(true);
    expect(isDraftOutdated(gone, EMPTY_DRAFT)).toBe(false);
    expect(isDraftOutdated(makeFixtureView({ ...elsewhere, trades: [INCOMING] }), DRAFT)).toBe(
      false,
    );
    const setup = makeFixtureView({ turn: null, trades: [] });
    expect(isDraftOutdated(setup, DRAFT)).toBe(true);
    const own = { ...elsewhere, turn: { ...elsewhere.turn, seat: 0 as const }, trades: [] };
    expect(isDraftOutdated(makeFixtureView(own), DRAFT)).toBe(false);
    expect(isDraftOutdated(makeFixtureView({ ...own, phase: 'awaiting-decisions' }), DRAFT)).toBe(
      false,
    );
  });
});
