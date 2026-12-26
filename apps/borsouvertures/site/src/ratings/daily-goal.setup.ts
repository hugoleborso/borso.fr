import { type CalendarDay, deriveCalendarDay } from '@domain/calendar-day.core';
import { readNow, readUtcOffsetMinutes } from '@/review/review-effects.setup';
import { keepPickedGoal, useAppState } from '@/state/appState';
import { findGoalOfDay } from './daily-goal.core';

function readToday(): CalendarDay {
  return deriveCalendarDay(readNow(), readUtcOffsetMinutes());
}

export function storeDailyGoal(points: number): void {
  keepPickedGoal({ fromDay: readToday(), points });
}

// @FollowsBlueprint hook-external-store
export function useGoalOfToday(): number {
  return findGoalOfDay(useAppState().pickedGoals, readToday());
}
