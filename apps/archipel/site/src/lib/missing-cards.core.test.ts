import { describe, expect, it } from 'vitest';
import { projectPrice } from './missing-cards.core';

const CITY = { wheat: 2, ore: 3 };

// @FollowsBlueprint test-pure-unit
describe('projectPrice', () => {
  it('lays out one card per unit of the price, held ones first within each resource', () => {
    expect(projectPrice(CITY, { wheat: 1, ore: 2 })).toStrictEqual([
      { card: 'wheat', isHeld: true },
      { card: 'wheat', isHeld: false },
      { card: 'ore', isHeld: true },
      { card: 'ore', isHeld: true },
      { card: 'ore', isHeld: false },
    ]);
  });

  it('misses every card of an empty hand and none of a rich one', () => {
    expect(projectPrice(CITY, {}).map(({ isHeld }) => isHeld)).toStrictEqual(
      Array.from({ length: 5 }, () => false),
    );
    expect(projectPrice(CITY, { wheat: 9, ore: 9 }).every(({ isHeld }) => isHeld)).toBe(true);
  });

  it('keeps the order of the resources, whatever the order of the price', () => {
    const settlement = { wheat: 1, wool: 1, brick: 1, wood: 1 };
    expect(projectPrice(settlement, {}).map(({ card }) => card)).toStrictEqual([
      'wood',
      'brick',
      'wheat',
      'wool',
    ]);
  });
});
