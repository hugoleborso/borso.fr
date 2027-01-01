import { describe, expect, it } from 'vitest';
import { describeTextFit, selectLargestFit } from './text-fit.core';

const RANGE = { smallest: 12, largest: 100.7 };

// @FollowsBlueprint test-pure-unit
describe('selectLargestFit', () => {
  it.each([12, 13, 47, 99, 100])('finds that %i is the largest size that fits', (limit) => {
    expect(selectLargestFit(RANGE, (size) => size <= limit)).toBe(limit);
  });

  it('keeps the smallest size when none fits, so the text stays readable', () => {
    expect(selectLargestFit(RANGE, () => false)).toBe(12);
  });

  it('keeps the smallest size in a room lower than it', () => {
    expect(selectLargestFit({ smallest: 12, largest: 5 }, () => true)).toBe(12);
  });
});

describe('describeTextFit', () => {
  const BOX = { clientWidth: 100, clientHeight: 40 };

  it.each([
    [100, 40, true, false],
    [101, 40, false, false],
    [100, 41, false, true],
  ])(
    'holds a text of %i by %i: %s, too tall: %s',
    (scrollWidth, offsetHeight, isHeld, isOverfull) => {
      expect(describeTextFit({ scrollWidth, offsetHeight }, BOX)).toEqual({ isHeld, isOverfull });
    },
  );
});
