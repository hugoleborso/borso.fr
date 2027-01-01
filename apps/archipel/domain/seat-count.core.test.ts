import { describe, expect, it } from 'vitest';
import { isSeatCount } from './seat-count.core';

// @FollowsBlueprint test-pure-unit
describe('isSeatCount', () => {
  it('accepts a whole number of seats a table can hold', () => {
    expect([1, 2, 3, 4, 5, 6, 7].filter(isSeatCount)).toEqual([2, 3, 4, 5, 6]);
  });

  it('refuses a part of a seat and anything that is not a number', () => {
    expect([2.5, Number.NaN, '4', null, undefined].map(isSeatCount)).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
  });
});
