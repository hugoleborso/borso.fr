import { type CalendarDay, deriveCalendarDay } from '@domain/calendar-day.core';
import type { CardState } from './scheduler.core';

// @FollowsBlueprint core-decision
export function readDueInstant(
  state: CardState | undefined,
  day: CalendarDay,
  utcOffsetMinutes: number,
): string | null {
  if (state === undefined) return null;
  const isDue = deriveCalendarDay(new Date(state.dueAt), utcOffsetMinutes) <= day;
  return isDue ? state.dueAt : null;
}
