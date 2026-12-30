import { RESOURCES } from '@domain/board/board.types';
import { describe, expect, it } from 'vitest';
import {
  composeAnswer,
  composeConfirm,
  composeCounter,
  composeOffer,
  composeWithdraw,
  cycleReceived,
  dropCard,
  EMPTY_DRAFT,
  findBankTrade,
  isDraftComplete,
  isDraftStarted,
  liftCard,
  listTrayCards,
  MAXIMUM_RECEIVED_OF_ONE_CARD,
  readBankRate,
  canSendDraft,
  isTrayRowCrowded,
} from './trade-draft.core';

const BANK_WOOD_FOR_ORE = {
  type: 'trade-with-bank',
  give: { wood: 4 },
  receive: { ore: 1 },
} as const;
const BANK_BRICK_FOR_ORE = {
  type: 'trade-with-bank',
  give: { brick: 2 },
  receive: { ore: 1 },
} as const;

// @FollowsBlueprint test-pure-unit
describe('liftCard and dropCard', () => {
  it('lifts a card up to what the hand holds', () => {
    const once = liftCard(EMPTY_DRAFT, 'wood', { wood: 1 });
    expect(once.give).toEqual({ wood: 1 });
    expect(liftCard(once, 'wood', { wood: 1 })).toBe(once);
  });

  it('drops a lifted card back and forgets an empty count', () => {
    expect(dropCard({ give: { wood: 2 }, receive: {} }, 'wood').give).toEqual({ wood: 1 });
    expect(dropCard({ give: { wood: 1 }, receive: {} }, 'wood').give).toEqual({});
  });
});

describe('cycleReceived', () => {
  it('counts up to the most of one card, then back to none', () => {
    let draft = EMPTY_DRAFT;
    for (let tap = 0; tap < MAXIMUM_RECEIVED_OF_ONE_CARD; tap += 1)
      draft = cycleReceived(draft, 'ore');
    expect(draft.receive).toEqual({ ore: MAXIMUM_RECEIVED_OF_ONE_CARD });
    expect(cycleReceived(draft, 'ore').receive).toEqual({});
  });
});

describe('isDraftStarted and isDraftComplete', () => {
  it('starts with one card on either side and completes with both', () => {
    expect(isDraftStarted(EMPTY_DRAFT)).toBe(false);
    expect(isDraftStarted({ give: {}, receive: { ore: 1 } })).toBe(true);
    expect(isDraftComplete({ give: {}, receive: { ore: 1 } })).toBe(false);
    expect(isDraftComplete({ give: { wood: 1 }, receive: {} })).toBe(false);
    expect(isDraftComplete({ give: { wood: 1 }, receive: { ore: 1 } })).toBe(true);
  });
});

describe('readBankRate', () => {
  it('reads the rate of a bank or port trade, and none for anything else or a mixed rate', () => {
    expect(readBankRate({ type: 'trade-with-bank', give: { brick: 2 }, receive: { ore: 1 } })).toBe(
      2,
    );
    expect(
      readBankRate({ type: 'trade-with-bank', give: { wood: 8 }, receive: { ore: 1, wool: 1 } }),
    ).toBe(4);
    expect(
      readBankRate({ type: 'trade-with-bank', give: { brick: 2, wheat: 3 }, receive: { ore: 2 } }),
    ).toBeNull();
    expect(readBankRate({ type: 'roll' })).toBeNull();
    expect(readBankRate(null)).toBeNull();
  });
});

describe('findBankTrade', () => {
  it('finds the listed bank trade with the same cards', () => {
    const legal = [{ type: 'roll' } as const, BANK_BRICK_FOR_ORE, BANK_WOOD_FOR_ORE];
    expect(findBankTrade({ give: { wood: 4 }, receive: { ore: 1 } }, legal)).toBe(
      BANK_WOOD_FOR_ORE,
    );
    expect(findBankTrade({ give: { wood: 4 }, receive: { ore: 2 } }, legal)).toBeNull();
  });
});

describe('composeOffer and composeCounter', () => {
  const draft = { give: { wood: 1 }, receive: { ore: 1 } };

  it('offers the draft to the chosen seats', () => {
    expect(composeOffer(draft, [1, 2])).toEqual({
      type: 'offer-trade',
      give: { wood: 1 },
      receive: { ore: 1 },
      recipients: [1, 2],
    });
  });

  it('counters an offer with the draft', () => {
    expect(composeCounter(draft, 7)).toEqual({
      type: 'answer-trade',
      offer: 7,
      answer: { kind: 'counter', give: { wood: 1 }, receive: { ore: 1 } },
    });
  });
});

describe('listTrayCards', () => {
  it('lists every held card, commodities included, when no card is offered', () => {
    expect(listTrayCards({ coin: 1, ore: 2 })).toEqual([
      { card: 'ore', count: 2, isHeld: true },
      { card: 'coin', count: 1, isHeld: true },
    ]);
  });

  it('adds the offered cards that are not held, and no other card', () => {
    expect(listTrayCards({ ore: 2 }, RESOURCES)).toEqual([
      { card: 'wood', count: 0, isHeld: false },
      { card: 'brick', count: 0, isHeld: false },
      { card: 'wheat', count: 0, isHeld: false },
      { card: 'wool', count: 0, isHeld: false },
      { card: 'ore', count: 2, isHeld: true },
    ]);
  });
});

describe('the offer follow-ups', () => {
  it('withdraws, confirms with a partner, or answers an offer', () => {
    expect(composeWithdraw(7)).toEqual({ type: 'withdraw-trade', offer: 7 });
    expect(composeConfirm(7, 2)).toEqual({ type: 'confirm-trade', offer: 7, partner: 2 });
    expect(composeAnswer(7, 'accept')).toEqual({
      type: 'answer-trade',
      offer: 7,
      answer: { kind: 'accept' },
    });
    expect(composeAnswer(7, 'refuse')).toEqual({
      type: 'answer-trade',
      offer: 7,
      answer: { kind: 'refuse' },
    });
  });
});

describe('canSendDraft', () => {
  it('sends a whole draft, once', () => {
    const whole = { give: { wood: 1 }, receive: { ore: 1 } };
    expect(canSendDraft(whole, false)).toBe(true);
    expect(canSendDraft(whole, true)).toBe(false);
    expect(canSendDraft({ ...whole, receive: {} }, false)).toBe(false);
  });
});

describe('isTrayRowCrowded', () => {
  it('crowds the row of a draft from the sixth card', () => {
    expect(isTrayRowCrowded(5, true)).toBe(false);
    expect(isTrayRowCrowded(6, true)).toBe(true);
    expect(isTrayRowCrowded(6, false)).toBe(false);
  });
});
