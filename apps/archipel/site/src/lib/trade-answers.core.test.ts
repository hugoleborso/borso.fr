import type { TradeOffer } from '@domain/game-state.types';
import { describe, expect, it } from 'vitest';
import {
  hasCounter,
  hasManyKinds,
  isDenseCounter,
  isLongCounter,
  readAnswer,
  readCounterForProposer,
  readSentAnswer,
} from './trade-answers.core';

const COUNTER = { kind: 'counter', give: { brick: 1 }, receive: { wool: 2 } } as const;
const OFFER: TradeOffer = {
  id: 1,
  from: 0,
  give: { wood: 1 },
  receive: { ore: 1 },
  recipients: [1, 2, 3],
  answers: [
    { seat: 1, answer: COUNTER },
    { seat: 2, answer: { kind: 'accept' } },
  ],
  expiresAt: null,
};

// @FollowsBlueprint test-pure-unit
describe('the answers to an offer', () => {
  it('reads the answer of one seat, and none before it answers', () => {
    expect(readAnswer(OFFER, 1)).toEqual(COUNTER);
    expect(readAnswer(OFFER, 2)).toEqual({ kind: 'accept' });
    expect(readAnswer(OFFER, 3)).toBeNull();
    expect(readAnswer(OFFER, null)).toBeNull();
    expect(readAnswer(null, 1)).toBeNull();
  });

  it('turns a counter-offer to the side of the proposer, who gives what its author receives', () => {
    expect(readCounterForProposer(OFFER, 1)).toEqual({ give: { wool: 2 }, receive: { brick: 1 } });
    expect(readCounterForProposer(OFFER, 2)).toBeNull();
    expect(readCounterForProposer(OFFER, 3)).toBeNull();
  });

  it('says whether a counter-offer came back', () => {
    expect(hasCounter(OFFER)).toBe(true);
    expect(hasCounter({ ...OFFER, answers: [{ seat: 2, answer: { kind: 'accept' } }] })).toBe(
      false,
    );
    expect(hasCounter({ ...OFFER, answers: [] })).toBe(false);
  });

  it('says whether one side of a counter-offer holds more kinds than a column', () => {
    const four = { wood: 1, brick: 2, wheat: 1, wool: 1 };
    const five = { ...four, ore: 1 };
    expect(isLongCounter({ give: four, receive: four })).toBe(false);
    expect(isLongCounter({ give: five, receive: { coin: 1 } })).toBe(true);
    expect(isLongCounter({ give: { coin: 1 }, receive: five })).toBe(true);
    expect(isLongCounter({ give: { ...four, ore: 0 }, receive: {} })).toBe(false);
  });

  it('says whether a counter-offer shows more cards and counts than its two short rows hold', () => {
    const receive = { wood: 2, brick: 1, wool: 1 };
    expect(isDenseCounter({ give: { ore: 1 }, receive })).toBe(false);
    expect(isDenseCounter({ give: { ore: 1, coin: 0 }, receive })).toBe(false);
    expect(isDenseCounter({ give: { ore: 2 }, receive })).toBe(true);
    expect(isDenseCounter({ give: { ore: 1, coin: 1 }, receive })).toBe(true);
  });

  it('counts more kinds of card than a game without cities has', () => {
    const receive = { wood: 2, brick: 1, wool: 1, wheat: 1 };
    expect(hasManyKinds({ give: { ore: 3 }, receive })).toBe(false);
    expect(hasManyKinds({ give: { ore: 3, coin: 1 }, receive })).toBe(true);
  });

  it('says which of the three answers was sent', () => {
    const nothing = { counter: null, hasAccepted: false };
    expect(readSentAnswer(null)).toEqual(nothing);
    expect(readSentAnswer(COUNTER)).toEqual({ ...nothing, counter: COUNTER });
    expect(readSentAnswer({ kind: 'accept' })).toEqual({ ...nothing, hasAccepted: true });
    expect(readSentAnswer({ kind: 'refuse' })).toEqual(nothing);
  });
});
