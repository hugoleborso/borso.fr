import { describe, expect, it } from 'vitest';
import {
  addToDiscard,
  autoPickDiscard,
  countDiscarded,
  countHand,
  isDiscardComplete,
  keepHeldCards,
  projectDiscardCards,
  removeFromDiscard,
} from './discard-draft.core';

const HAND = { wood: 3, ore: 1 };

// @FollowsBlueprint test-pure-unit
describe('addToDiscard', () => {
  it('adds a card the hand still holds until enough are chosen', () => {
    expect(addToDiscard({}, 'wood', HAND, 2)).toEqual({ wood: 1 });
    const full = { wood: 2 };
    expect(addToDiscard(full, 'ore', HAND, 2)).toBe(full);
    const allOre = { ore: 1 };
    expect(addToDiscard(allOre, 'ore', HAND, 3)).toBe(allOre);
  });
});

describe('removeFromDiscard', () => {
  it('takes one card back and forgets an empty count', () => {
    expect(removeFromDiscard({ wood: 2 }, 'wood')).toEqual({ wood: 1 });
    expect(removeFromDiscard({ wood: 1 }, 'wood')).toEqual({});
  });
});

describe('autoPickDiscard', () => {
  it('discards from the largest pile first', () => {
    expect(autoPickDiscard({ wood: 3, ore: 2 }, 3)).toEqual({ wood: 2, ore: 1 });
  });

  it('stops once the hand is empty', () => {
    expect(autoPickDiscard({ wood: 1 }, 3)).toEqual({ wood: 1 });
  });
});

describe('counts', () => {
  it('counts the chosen cards and tells when the discard is complete', () => {
    expect(countDiscarded({ wood: 2, ore: 1 })).toBe(3);
    expect(isDiscardComplete({ wood: 2 }, 2)).toBe(true);
    expect(isDiscardComplete({ wood: 1 }, 2)).toBe(false);
    expect(countHand(HAND)).toBe(4);
  });
});

describe('projectDiscardCards', () => {
  it('splits each resource between kept and discarded', () => {
    const cards = projectDiscardCards(HAND, { wood: 1, ore: 1 });
    expect(cards[0]).toEqual({
      card: 'wood',
      kept: 2,
      discarded: 1,
      isKept: true,
      isDiscarded: true,
    });
    expect(cards.at(-1)).toEqual({
      card: 'ore',
      kept: 0,
      discarded: 1,
      isKept: false,
      isDiscarded: true,
    });
  });
});

describe('projectDiscardCards with commodities', () => {
  it('adds the commodities the hand holds after the resources', () => {
    expect(
      projectDiscardCards({ wood: 1, paper: 2, cloth: 0 }, {}).map((card) => card.card),
    ).toEqual(['wood', 'brick', 'wheat', 'wool', 'ore', 'paper']);
  });
});

describe('projectDiscardCards untouched', () => {
  it('marks no card discarded before any pick', () => {
    expect(projectDiscardCards({ wood: 2, ore: 1 }, {}).map((card) => card.isDiscarded)).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
  });

  it('keeps of the picked cards only the ones still held, and no more than asked', () => {
    expect(keepHeldCards({ wood: 2, ore: 2 }, { wood: 3, ore: 1 }, 4)).toStrictEqual({
      wood: 2,
      ore: 1,
    });
    expect(keepHeldCards({ wood: 2, coin: 2 }, { wood: 2, coin: 2 }, 3)).toStrictEqual({
      wood: 2,
      coin: 1,
    });
    expect(keepHeldCards({ wood: 1 }, { ore: 2 }, 1)).toStrictEqual({});
  });
});
