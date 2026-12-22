import { describe, expect, it } from 'vitest';
import { buildReviewEvent } from '@/review/review.test-utils';
import { projectDailyGoal } from './daily-goal.core';

function buildEvents(count: number) {
  return Array.from({ length: count }, (_, index) =>
    buildReviewEvent(index, `tactic:${String(index)}`, '2026-01-10T10:00:00.000Z'),
  );
}

// @FollowsBlueprint test-pure-unit
describe('projectDailyGoal', () => {
  it('counts ten points for each card recalled today', () => {
    const events = [
      ...buildEvents(2),
      buildReviewEvent(8, 'tactic:missed', '2026-01-10T10:00:00.000Z', 'missed'),
      buildReviewEvent(9, 'tactic:old', '2026-01-09T10:00:00.000Z'),
    ];
    expect(projectDailyGoal(events, '2026-01-10')).toEqual({
      points: 20,
      goal: 100,
      isReached: false,
    });
  });

  it('is reached at the goal', () => {
    expect(projectDailyGoal(buildEvents(9), '2026-01-10').isReached).toBe(false);
    expect(projectDailyGoal(buildEvents(10), '2026-01-10').isReached).toBe(true);
  });
});
