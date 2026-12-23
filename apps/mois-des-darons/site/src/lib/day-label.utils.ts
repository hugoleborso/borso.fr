import type { CalendarDay } from '@domain/paris-calendar.core';

const FRENCH = 'fr';

const weekdayFormat = new Intl.DateTimeFormat(FRENCH, {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
});

const monthDayFormat = new Intl.DateTimeFormat(FRENCH, {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
});

function readMidnight(day: CalendarDay): Date {
  return new Date(`${day}T00:00:00Z`);
}

// @FollowsBlueprint helper-module
export function formatWeekday(day: CalendarDay): string {
  const label = weekdayFormat.format(readMidnight(day));
  return `${label.charAt(0).toLocaleUpperCase(FRENCH)}${label.slice(1)}`;
}

export function formatMonthDay(day: CalendarDay): string {
  return monthDayFormat.format(readMidnight(day));
}
