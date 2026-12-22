import type { CalendarDay } from '@domain/calendar-day.core';
import type { PointsProjection } from './points.core';

export const DAILY_POINTS_GOAL = 100;

export interface DailyGoal {
  points: number;
  goal: number;
  isReached: boolean;
}

// @FollowsBlueprint core-projection
export function readDailyGoal(projection: PointsProjection, day: CalendarDay): DailyGoal {
  const points = projection.pointsByDay.get(day) ?? 0;
  return { points, goal: DAILY_POINTS_GOAL, isReached: points >= DAILY_POINTS_GOAL };
}

export function countMissingPoints(goal: DailyGoal): number {
  return Math.max(0, goal.goal - goal.points);
}
