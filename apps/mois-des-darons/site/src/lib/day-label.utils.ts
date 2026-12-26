import type { CalendarDay } from '@domain/paris-calendar.core';

const FRENCH = 'fr';
const YEAR_STARTING_ON_A_MONDAY = 2024;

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

const weekdayNameFormat = new Intl.DateTimeFormat(FRENCH, { timeZone: 'UTC', weekday: 'long' });

const shortWeekdayNameFormat = new Intl.DateTimeFormat(FRENCH, {
  timeZone: 'UTC',
  weekday: 'short',
});

const hourOfDayFormat = new Intl.NumberFormat(FRENCH, { style: 'unit', unit: 'hour' });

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

export function formatDayNumber(day: CalendarDay): string {
  return String(readMidnight(day).getUTCDate());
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

function selectDayNamed(weekday: string): Date {
  return new Date(Date.UTC(YEAR_STARTING_ON_A_MONDAY, 0, Number(weekday)));
}

export function formatWeekdayName(weekday: string): string {
  return weekdayNameFormat.format(selectDayNamed(weekday));
}

export function formatShortWeekdayName(weekday: string): string {
  return shortWeekdayNameFormat.format(selectDayNamed(weekday));
}

export function formatWeekdayNameInitial(weekday: string): string {
  return weekdayInitialFormat.format(selectDayNamed(weekday));
}

export function formatHourOfDay(hour: string): string {
  return hourOfDayFormat.format(Number(hour));
}
