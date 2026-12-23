import { describe, expect, it } from 'vitest';
import { readWholeNumber } from './whole-number.core';

const BOUNDS = { minimum: 1, maximum: 100 };

// @FollowsBlueprint test-pure-unit
describe('readWholeNumber', () => {
  it.each([
    ['1', 1],
    [' 30 ', 30],
    ['100', 100],
  ])('reads %j', (typed, amount) => {
    expect(readWholeNumber(typed, BOUNDS)).toBe(amount);
  });

  it.each(['', '0', '101', '12.5', '-3', 'x5', '5x'])('refuses %j', (typed) => {
    expect(readWholeNumber(typed, BOUNDS)).toBeNull();
  });
});
