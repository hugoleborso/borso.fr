import { NO_BONUS, selectMaximumBonusCount } from '@domain/scoring.core';
import { describe, expect, it } from 'vitest';
import { addBonus, hasBonus, isBonusFull, removeBonus } from './bonus-count.core';

const FULL_FOURTEENS = {
  ...NO_BONUS,
  standardFourteen: selectMaximumBonusCount('standardFourteen', false),
};

// @FollowsBlueprint test-pure-unit
describe('isBonusFull', () => {
  it('is full at the maximum count of the kind and not below it', () => {
    expect(isBonusFull(FULL_FOURTEENS, 'standardFourteen', false)).toBe(true);
    expect(isBonusFull({ ...NO_BONUS, standardFourteen: 2 }, 'standardFourteen', false)).toBe(
      false,
    );
  });
});

describe('the maximum of the game', () => {
  it('takes a seventh pirate with the expansion only', () => {
    const sixPirates = { ...NO_BONUS, pirateBySkullKing: 6 };
    expect(addBonus(sixPirates, 'pirateBySkullKing', false)).toBe(sixPirates);
    expect(addBonus(sixPirates, 'pirateBySkullKing', true).pirateBySkullKing).toBe(7);
  });

  it('takes a card of the expansion in a game that has it only', () => {
    expect(addBonus(NO_BONUS, 'expansionEight', false)).toBe(NO_BONUS);
    expect(addBonus(NO_BONUS, 'expansionEight', true).expansionEight).toBe(1);
  });
});

describe('hasBonus', () => {
  it('holds a bonus from one card on', () => {
    expect(hasBonus(NO_BONUS, 'loot')).toBe(false);
    expect(hasBonus({ ...NO_BONUS, loot: 1 }, 'loot')).toBe(true);
  });
});

describe('addBonus', () => {
  it('adds one card of the kind it names', () => {
    expect(addBonus(NO_BONUS, 'pirateBySkullKing', false)).toEqual({
      ...NO_BONUS,
      pirateBySkullKing: 1,
    });
  });

  it('adds several colour 14s up to the maximum', () => {
    expect(addBonus({ ...NO_BONUS, standardFourteen: 2 }, 'standardFourteen', false)).toEqual(
      FULL_FOURTEENS,
    );
  });

  it('changes nothing at the maximum count', () => {
    expect(addBonus(FULL_FOURTEENS, 'standardFourteen', false)).toBe(FULL_FOURTEENS);
  });
});

describe('removeBonus', () => {
  it('removes one card of the kind it names', () => {
    expect(removeBonus(FULL_FOURTEENS, 'standardFourteen')).toEqual({
      ...NO_BONUS,
      standardFourteen: 2,
    });
  });

  it('changes nothing with no card of the kind', () => {
    expect(removeBonus(NO_BONUS, 'loot')).toBe(NO_BONUS);
  });
});
