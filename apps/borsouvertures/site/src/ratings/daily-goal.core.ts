import type { CalendarDay } from '@domain/calendar-day.core';
import type { CardId, ReviewEvent } from '@domain/review-event.core';
import { type PointsProjection, projectPoints } from './points.core';

export const DAILY_POINTS_GOAL = 100;

export interface DailyGoal {
  points: number;
  goal: number;
  isReached: boolean;
}

export function readDailyGoal(projection: PointsProjection, day: CalendarDay): DailyGoal {
  const points = projection.pointsByDay.get(day) ?? 0;
  return { points, goal: DAILY_POINTS_GOAL, isReached: points >= DAILY_POINTS_GOAL };
}

// @FollowsBlueprint core-projection
export function projectDailyGoal(
  events: readonly ReviewEvent[],
  ratingByCardId: ReadonlyMap<CardId, number>,
  today: CalendarDay,
  now: Date,
): DailyGoal {
  return readDailyGoal(projectPoints(events, ratingByCardId, now), today);
}

export function countMissingPoints(goal: DailyGoal): number {
  return Math.max(0, goal.goal - goal.points);
}
