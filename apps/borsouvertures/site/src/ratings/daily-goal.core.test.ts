import { describe, expect, it } from 'vitest';
import { countMissingPoints, readDailyGoal } from './daily-goal.core';

const DAY = '2026-03-10';

function readGoalOf(points: number) {
  return readDailyGoal({ total: points, pointsByDay: new Map([[DAY, points]]) }, DAY);
}

// @FollowsBlueprint test-pure-unit
describe('readDailyGoal', () => {
  it('is 0 of 100 on a day with no answer', () => {
    const goal = readDailyGoal({ total: 100, pointsByDay: new Map([[DAY, 100]]) }, '2026-03-11');
    expect(goal).toEqual({ points: 0, goal: 100, isReached: false });
    expect(countMissingPoints(goal)).toBe(100);
  });

  it('is reached at exactly 100 points', () => {
    expect(readGoalOf(100)).toEqual({ points: 100, goal: 100, isReached: true });
    expect(readGoalOf(99).isReached).toBe(false);
  });

  it('names the points still missing, and none past the goal', () => {
    expect(countMissingPoints(readGoalOf(80))).toBe(20);
    expect(countMissingPoints(readGoalOf(120))).toBe(0);
  });
});
