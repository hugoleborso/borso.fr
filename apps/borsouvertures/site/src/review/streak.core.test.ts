import { describe, expect, it } from 'vitest';
import { buildReviewEvent } from './review.test-utils';
import { countGoalDays, countStreakDays } from './streak.core';

const NOW = new Date('2026-03-20T12:00:00.000Z');
const NO_RATING = new Map<string, number>();
const BLUNDERS_THAT_REACH_THE_GOAL = 5;

function buildDay(day: string, recalledBlunders = BLUNDERS_THAT_REACH_THE_GOAL) {
  return Array.from({ length: recalledBlunders }, (_unused, index) =>
    buildReviewEvent(index, `blunder:${index}`, `${day}T08:00:00.000Z`, 'recalled', {
      id: `${day}-${index}`,
    }),
  );
}

// @FollowsBlueprint test-pure-unit
describe('countStreakDays', () => {
  it('is 0 when nothing was answered', () => {
    expect(countStreakDays([], NO_RATING, [], '2026-03-10', NOW)).toBe(0);
  });

  it('counts the consecutive days that reached the goal, ending today', () => {
    const events = [
      ...buildDay('2026-03-08'),
      ...buildDay('2026-03-09'),
      ...buildDay('2026-03-10'),
    ];
    expect(countStreakDays(events, NO_RATING, [], '2026-03-10', NOW)).toBe(3);
  });

  it('keeps a streak that ended yesterday while today is under the goal', () => {
    const events = [
      ...buildDay('2026-03-08'),
      ...buildDay('2026-03-09'),
      ...buildDay('2026-03-10', 4),
    ];
    expect(countStreakDays(events, NO_RATING, [], '2026-03-10', NOW)).toBe(2);
  });

  it('is 0 for a streak that ended two days ago', () => {
    expect(countStreakDays(buildDay('2026-03-08'), NO_RATING, [], '2026-03-10', NOW)).toBe(0);
  });

  it('stops at a day that fell short of the goal', () => {
    const events = [
      ...buildDay('2026-03-07'),
      ...buildDay('2026-03-08', 4),
      ...buildDay('2026-03-09'),
      ...buildDay('2026-03-10'),
    ];
    expect(countStreakDays(events, NO_RATING, [], '2026-03-10', NOW)).toBe(2);
  });

  it('crosses a month boundary', () => {
    const events = [...buildDay('2026-02-28'), ...buildDay('2026-03-01')];
    expect(countStreakDays(events, NO_RATING, [], '2026-03-01', NOW)).toBe(2);
  });

  it('counts the bonus of a hard card', () => {
    const events = Array.from({ length: 4 }, (_unused, index) =>
      buildReviewEvent(index, `tactic:${index}`, '2026-03-10T08:00:00.000Z'),
    );
    const ratings = new Map(events.map((event) => [event.cardId, 2400]));
    expect(countStreakDays(events, NO_RATING, [], '2026-03-10', NOW)).toBe(0);
    expect(countStreakDays(events, ratings, [], '2026-03-10', NOW)).toBe(1);
  });
});

describe('countGoalDays', () => {
  it('reads a projection already made', () => {
    const pointsByDay = new Map([
      ['2026-03-09', 100],
      ['2026-03-10', 99],
    ]);
    expect(countGoalDays({ total: 199, pointsByDay }, [], '2026-03-10')).toBe(1);
  });

  it('neither lights nor puts out a past day when the goal changes', () => {
    const pointsByDay = new Map([
      ['2026-03-07', 100],
      ['2026-03-08', 250],
      ['2026-03-09', 120],
    ]);
    const projection = { total: 470, pointsByDay };
    const raised = [{ fromDay: '2026-03-10', points: 500 }];
    expect(countGoalDays(projection, raised, '2026-03-10')).toBe(3);
    const raisedThenLowered = [
      { fromDay: '2026-03-08', points: 200 },
      { fromDay: '2026-03-10', points: 100 },
    ];
    expect(countGoalDays(projection, raisedThenLowered, '2026-03-10')).toBe(0);
  });

  it('stands on yesterday when a higher goal is picked after the one of today was reached', () => {
    const pointsByDay = new Map([
      ['2026-03-09', 100],
      ['2026-03-10', 130],
    ]);
    const projection = { total: 230, pointsByDay };
    expect(countGoalDays(projection, [], '2026-03-10')).toBe(2);
    const raised = [{ fromDay: '2026-03-10', points: 150 }];
    expect(countGoalDays(projection, raised, '2026-03-10')).toBe(1);
  });
});
