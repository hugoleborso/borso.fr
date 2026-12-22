import { describe, expect, it } from 'vitest';
import type { HandCard } from '../board/board.types';
import {
  addCards,
  changeCount,
  countCards,
  hasCards,
  hasCommonCard,
  hasOnlyResources,
  isCountableHand,
  readCount,
  removeCards,
} from './hand.core';

// @FollowsBlueprint test-pure-unit
describe('a hand of cards', () => {
  it('reads an absent card as none', () => {
    expect([
      readCount<HandCard>({ wood: 2 }, 'wood'),
      readCount<HandCard>({ wood: 2 }, 'ore'),
    ]).toEqual([2, 0]);
  });

  it('counts resources and commodities together', () => {
    expect(countCards({ wood: 2, ore: 1, coin: 3 })).toBe(6);
  });

  it('changes one count and keeps the others', () => {
    expect(changeCount<HandCard>({ wood: 2, ore: 1 }, 'wood', 1)).toEqual({ wood: 3, ore: 1 });
    expect(changeCount<HandCard>({ ore: 1 }, 'wool', 2)).toEqual({ ore: 1, wool: 2 });
  });

  it('drops a count that falls to zero, so two equal hands compare equal', () => {
    expect(changeCount<HandCard>({ wood: 2, ore: 1 }, 'wood', -2)).toStrictEqual({ ore: 1 });
  });

  it('adds and removes whole hands', () => {
    expect(addCards({ wood: 1 }, { wood: 1, paper: 2 })).toStrictEqual({ wood: 2, paper: 2 });
    expect(removeCards({ wood: 2, paper: 2 }, { paper: 2 })).toStrictEqual({ wood: 2 });
  });

  it('holds a set of cards only when it has at least as many of each', () => {
    expect(hasCards({ wood: 2, ore: 1 }, { wood: 2, ore: 1 })).toBe(true);
    expect(hasCards({ wood: 2 }, { wood: 2, ore: 1 })).toBe(false);
    expect(hasCards({ coin: 1 }, { coin: 2 })).toBe(false);
  });

  it('is countable only with whole, non-negative counts', () => {
    expect(isCountableHand({ wood: 0, ore: 2 })).toBe(true);
    expect(isCountableHand({ wood: -1 })).toBe(false);
    expect(isCountableHand({ wood: 0.5 })).toBe(false);
  });

  it('shares a card with another hand only when both hold some of it', () => {
    expect(hasCommonCard({ wood: 1 }, { wood: 2 })).toBe(true);
    expect(hasCommonCard({ wood: 1, ore: 0 }, { ore: 1 })).toBe(false);
    expect(hasCommonCard({ coin: 1 }, { coin: 1 })).toBe(true);
  });

  it('holds only resources when no commodity is in it', () => {
    expect(hasOnlyResources({ wood: 1, ore: 2 })).toBe(true);
    expect(hasOnlyResources({ wood: 1, cloth: 1 })).toBe(false);
  });
});
