import { describe, expect, it } from 'vitest';
import { readGoalPoints } from './goal-form.core';

// @FollowsBlueprint test-pure-unit
describe('readGoalPoints', () => {
  it.each([
    ['250', 250],
    [' 1 ', 1],
    ['9999', 9_999],
  ])('reads %j as a goal', (typed, goalPoints) => {
    expect(readGoalPoints(typed)).toBe(goalPoints);
  });

  it.each(['', '0', '10000', '12.5', '-3', 'x250', '250x'])('refuses %j', (typed) => {
    expect(readGoalPoints(typed)).toBeNull();
  });
});
