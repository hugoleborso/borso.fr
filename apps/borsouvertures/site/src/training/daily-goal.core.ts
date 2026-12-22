import type { CalendarDay } from '@domain/calendar-day.core';
import type { ReviewEvent } from '@domain/review-event.core';
import type { DailyGoal } from './training-machine.types';

export const POINTS_PER_RECALLED_CARD = 10;
export const DAILY_GOAL_POINTS = 100;

// @FollowsBlueprint core-projection
export function projectDailyGoal(events: readonly ReviewEvent[], today: CalendarDay): DailyGoal {
  const recalledToday = events.filter(
    (event) => event.calendarDay === today && event.outcome === 'recalled',
  );
  const points = recalledToday.length * POINTS_PER_RECALLED_CARD;
  return { points, goal: DAILY_GOAL_POINTS, isReached: points >= DAILY_GOAL_POINTS };
}
