import type { CalendarDay } from '@domain/calendar-day.core';
import type { PointsProjection } from './points.core';

export const DEFAULT_DAILY_GOAL = 100;
const HIGHEST_DAILY_GOAL = 500;
const DAILY_GOAL_STEP = 50;

export interface PickedGoal {
  fromDay: CalendarDay;
  points: number;
}

export interface DailyGoal {
  points: number;
  goal: number;
  isReached: boolean;
}

export function listDailyGoalChoices(): number[] {
  return Array.from(
    { length: (HIGHEST_DAILY_GOAL - DEFAULT_DAILY_GOAL) / DAILY_GOAL_STEP + 1 },
    (_unused, index) => DEFAULT_DAILY_GOAL + index * DAILY_GOAL_STEP,
  );
}

export function isDailyGoalChoice(value: unknown): value is number {
  return listDailyGoalChoices().some((choice) => choice === value);
}

export function toDailyGoalChoice(value: string, current: number): number {
  return listDailyGoalChoices().find((choice) => String(choice) === value) ?? current;
}

export function pickGoal(pickedGoals: readonly PickedGoal[], picked: PickedGoal): PickedGoal[] {
  return [...pickedGoals.filter((goal) => goal.fromDay < picked.fromDay), picked];
}

export function findGoalOfDay(pickedGoals: readonly PickedGoal[], day: CalendarDay): number {
  return (
    [...pickedGoals].reverse().find((goal) => goal.fromDay <= day)?.points ?? DEFAULT_DAILY_GOAL
  );
}

// @FollowsBlueprint core-projection
export function readDailyGoal(
  projection: PointsProjection,
  pickedGoals: readonly PickedGoal[],
  day: CalendarDay,
): DailyGoal {
  const points = projection.pointsByDay.get(day) ?? 0;
  const goal = findGoalOfDay(pickedGoals, day);
  return { points, goal, isReached: points >= goal };
}

export function countMissingPoints(goal: DailyGoal): number {
  return Math.max(0, goal.goal - goal.points);
}
