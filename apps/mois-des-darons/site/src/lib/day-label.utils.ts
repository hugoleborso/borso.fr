import type { CalendarDay } from '@domain/paris-calendar.core';

const FRENCH = 'fr';

const weekdayFormat = new Intl.DateTimeFormat(FRENCH, {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
});

const shortWeekdayFormat = new Intl.DateTimeFormat(FRENCH, {
  timeZone: 'UTC',
  weekday: 'short',
  day: 'numeric',
});

const weekdayInitialFormat = new Intl.DateTimeFormat(FRENCH, {
  timeZone: 'UTC',
  weekday: 'narrow',
});

const monthDayFormat = new Intl.DateTimeFormat(FRENCH, {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
});

const hourFormat = new Intl.DateTimeFormat(FRENCH, {
  timeZone: 'Europe/Paris',
  hour: '2-digit',
  minute: '2-digit',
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

export function formatShortWeekday(day: CalendarDay): string {
  return shortWeekdayFormat.format(readMidnight(day));
}

export function formatHour(instant: string): string {
  return hourFormat.format(new Date(instant));
}

export function formatWeekdayInitial(day: CalendarDay): string {
  return weekdayInitialFormat.format(readMidnight(day));
}
