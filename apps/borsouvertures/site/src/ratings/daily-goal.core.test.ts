import { describe, expect, it } from 'vitest';
import {
  countMissingPoints,
  findGoalOfDay,
  isDailyGoalChoice,
  listDailyGoalChoices,
  type PickedGoal,
  pickGoal,
  readDailyGoal,
  toDailyGoalChoice,
} from './daily-goal.core';

const DAY = '2026-03-10';

function readGoalOf(points: number, pickedGoals: readonly PickedGoal[] = []) {
  return readDailyGoal({ total: points, pointsByDay: new Map([[DAY, points]]) }, pickedGoals, DAY);
}

// @FollowsBlueprint test-pure-unit
describe('readDailyGoal', () => {
  it('is 0 of 100 on a day with no answer', () => {
    const projection = { total: 100, pointsByDay: new Map([[DAY, 100]]) };
    const goal = readDailyGoal(projection, [], '2026-03-11');
    expect(goal).toEqual({ points: 0, goal: 100, isReached: false });
    expect(countMissingPoints(goal)).toBe(100);
  });

  it('is reached at exactly 100 points until he picks another goal', () => {
    expect(readGoalOf(100)).toEqual({ points: 100, goal: 100, isReached: true });
    expect(readGoalOf(99).isReached).toBe(false);
  });

  it('is reached at exactly the points he picked', () => {
    const pickedGoals = [{ fromDay: DAY, points: 250 }];
    expect(readGoalOf(249, pickedGoals)).toEqual({ points: 249, goal: 250, isReached: false });
    expect(readGoalOf(250, pickedGoals).isReached).toBe(true);
  });

  it('names the points still missing, and none past the goal', () => {
    expect(countMissingPoints(readGoalOf(80))).toBe(20);
    expect(countMissingPoints(readGoalOf(120))).toBe(0);
  });
});

describe('findGoalOfDay', () => {
  it('keeps the goal each day had, from the day of a pick to the day before the next', () => {
    const pickedGoals = [
      { fromDay: '2026-03-05', points: 300 },
      { fromDay: '2026-03-08', points: 150 },
    ];
    const days = ['2026-03-04', '2026-03-05', '2026-03-07', '2026-03-08', '2026-04-01'];
    expect(days.map((day) => findGoalOfDay(pickedGoals, day))).toEqual([100, 300, 300, 150, 150]);
  });
});

describe('pickGoal', () => {
  it('keeps the last pick of a day, and the picks of the days before', () => {
    const first = pickGoal([], { fromDay: '2026-03-08', points: 200 });
    const second = pickGoal(first, { fromDay: DAY, points: 500 });
    expect(pickGoal(second, { fromDay: DAY, points: 150 })).toEqual([
      { fromDay: '2026-03-08', points: 200 },
      { fromDay: DAY, points: 150 },
    ]);
  });

  it('forgets a pick of a later day, left by a clock that went back', () => {
    const ahead = [{ fromDay: '2026-03-11', points: 500 }];
    expect(pickGoal(ahead, { fromDay: DAY, points: 150 })).toEqual([{ fromDay: DAY, points: 150 }]);
  });
});

describe('the daily goal choices', () => {
  it('go from 100 to 500 points by steps of 50', () => {
    expect(listDailyGoalChoices()).toEqual([100, 150, 200, 250, 300, 350, 400, 450, 500]);
  });

  it('refuse any other value', () => {
    expect([100, 500].every(isDailyGoalChoice)).toBe(true);
    expect([50, 175, 550, '150', null].some(isDailyGoalChoice)).toBe(false);
  });

  it('read the choice a select hands back, and keep the current one on anything else', () => {
    expect(toDailyGoalChoice('250', 100)).toBe(250);
    expect(toDailyGoalChoice('175', 300)).toBe(300);
    expect(toDailyGoalChoice('', 300)).toBe(300);
  });
});
