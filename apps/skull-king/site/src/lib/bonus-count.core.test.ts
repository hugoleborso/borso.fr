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

describe('hasBonus', () => {
  it('holds a bonus from one card on', () => {
    expect(hasBonus(NO_BONUS, 'loot')).toBe(false);
    expect(hasBonus({ ...NO_BONUS, loot: 1 }, 'loot')).toBe(true);
  });
});

describe('addBonus', () => {
  it('writes one more card of its kind alone, with the count it saw', () => {
    const seen = { ...NO_BONUS, standardFourteen: 2, loot: 1 };
    expect(addBonus(seen, 'standardFourteen', false)).toStrictEqual({
      bonuses: { standardFourteen: 3 },
      seenBonuses: { standardFourteen: 2 },
    });
  });

  it('stays at the maximum count', () => {
    expect(addBonus(FULL_FOURTEENS, 'standardFourteen', false).bonuses).toStrictEqual({
      standardFourteen: 3,
    });
  });

  it('takes a seventh pirate with the expansion only', () => {
    const sixPirates = { ...NO_BONUS, pirateBySkullKing: 6 };
    expect(addBonus(sixPirates, 'pirateBySkullKing', false).bonuses.pirateBySkullKing).toBe(6);
    expect(addBonus(sixPirates, 'pirateBySkullKing', true).bonuses.pirateBySkullKing).toBe(7);
  });
});

describe('removeBonus', () => {
  it('writes one card less of its kind alone, with the count it saw', () => {
    expect(removeBonus({ ...FULL_FOURTEENS, loot: 1 }, 'standardFourteen')).toStrictEqual({
      bonuses: { standardFourteen: 2 },
      seenBonuses: { standardFourteen: 3 },
    });
  });

  it('stays at no card', () => {
    expect(removeBonus(NO_BONUS, 'loot').bonuses).toStrictEqual({ loot: 0 });
  });
});
