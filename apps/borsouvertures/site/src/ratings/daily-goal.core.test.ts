import { describe, expect, it } from 'vitest';
import { buildReviewEvent } from '@/review/review.test-utils';
import { countMissingPoints, projectDailyGoal } from './daily-goal.core';

const NOW = new Date('2026-03-20T12:00:00.000Z');

function buildBlundersRecalled(count: number) {
  return Array.from({ length: count }, (_unused, index) =>
    buildReviewEvent(index, `blunder:${index}`, '2026-03-10T08:00:00.000Z'),
  );
}

// @FollowsBlueprint test-pure-unit
describe('projectDailyGoal', () => {
  it('is 0 of 100 on a day with no answer', () => {
    const goal = projectDailyGoal(buildBlundersRecalled(5), new Map(), '2026-03-11', NOW);
    expect(goal).toEqual({ points: 0, goal: 100, isReached: false });
    expect(countMissingPoints(goal)).toBe(100);
  });

  it('is reached at exactly 100 points', () => {
    const goal = projectDailyGoal(buildBlundersRecalled(5), new Map(), '2026-03-10', NOW);
    expect(goal).toEqual({ points: 100, goal: 100, isReached: true });
    expect(countMissingPoints(goal)).toBe(0);
  });

  it('names the points still missing, and none past the goal', () => {
    const under = projectDailyGoal(buildBlundersRecalled(4), new Map(), '2026-03-10', NOW);
    const over = projectDailyGoal(buildBlundersRecalled(6), new Map(), '2026-03-10', NOW);
    expect(countMissingPoints(under)).toBe(20);
    expect(countMissingPoints(over)).toBe(0);
  });
});
