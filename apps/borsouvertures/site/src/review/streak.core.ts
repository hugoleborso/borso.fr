import { type CalendarDay, shiftCalendarDay } from '@domain/calendar-day.core';
import type { CardId, ReviewEvent } from '@domain/review-event.core';
import { type PickedGoal, readDailyGoal } from '@/ratings/daily-goal.core';
import { type PointsProjection, projectPoints } from '@/ratings/points.core';

export function countGoalDays(
  projection: PointsProjection,
  pickedGoals: readonly PickedGoal[],
  today: CalendarDay,
): number {
  const isGoalReachedOn = (day: CalendarDay) =>
    readDailyGoal(projection, pickedGoals, day).isReached;
  const lastDay = isGoalReachedOn(today) ? today : shiftCalendarDay(today, -1);
  let streakDays = 0;
  while (isGoalReachedOn(shiftCalendarDay(lastDay, -streakDays))) streakDays += 1;
  return streakDays;
}

// @FollowsBlueprint core-projection
export function countStreakDays(
  events: readonly ReviewEvent[],
  ratingByCardId: ReadonlyMap<CardId, number>,
  pickedGoals: readonly PickedGoal[],
  today: CalendarDay,
  now: Date,
): number {
  return countGoalDays(projectPoints(events, ratingByCardId, now), pickedGoals, today);
}
