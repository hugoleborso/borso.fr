import { buildRunnerBibLabel } from '@domain/bib-label.core';

const MILLISECONDS_PER_SECOND = 1_000;
const SECONDS_PER_MINUTE = 60;
const METRES_PER_KILOMETRE = 1_000;
const BYTES_PER_KILOBYTE = 1_024;
const DISTANCE_DECIMALS = 2;
const FILE_SIZE_DECIMALS = 1;
const TWO_DIGITS = 2;
const PERCENT_SCALE = 100;
const EMPTY_VALUE = '—';

function padTwoDigits(value: number): string {
  return `${value}`.padStart(TWO_DIGITS, '0');
}

export function formatHourMinute(instant: Date): string {
  return `${padTwoDigits(instant.getHours())}:${padTwoDigits(instant.getMinutes())}`;
}

export function formatDayMonthNumber(instant: Date): string {
  return `${padTwoDigits(instant.getDate())}/${padTwoDigits(instant.getMonth() + 1)}`;
}

export function formatShortMoment(instant: Date, locale: string): string {
  return instant.toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' });
}

export function formatShortDay(isoDay: string, locale: string): string {
  return new Date(`${isoDay}T12:00`).toLocaleDateString(locale);
}

export function formatRaceDate(instant: Date, locale: string): string {
  return instant.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

const RACE_DAYS_SEPARATOR = '·';

function formatDayMonth(instant: Date, locale: string): string {
  return `${padTwoDigits(instant.getDate())} ${instant.toLocaleDateString(locale, { month: 'long' })}`;
}

export type YearDigits = 'numeric' | '2-digit';

function formatDayMonthYear(instant: Date, locale: string, yearDigits: YearDigits): string {
  const monthYear = instant.toLocaleDateString(locale, { month: 'long', year: yearDigits });
  return `${padTwoDigits(instant.getDate())} ${monthYear}`;
}

export function formatRaceDays(
  startsAt: Date,
  endsAt: Date,
  locale: string,
  yearDigits: YearDigits = 'numeric',
): string {
  const lastDay = formatDayMonthYear(endsAt, locale, yearDigits);
  const isSameYear = startsAt.getFullYear() === endsAt.getFullYear();
  const isSameMonth = isSameYear && startsAt.getMonth() === endsAt.getMonth();
  if (isSameMonth && startsAt.getDate() === endsAt.getDate()) return lastDay;
  if (isSameMonth) return `${padTwoDigits(startsAt.getDate())}${RACE_DAYS_SEPARATOR}${lastDay}`;
  const firstDay = isSameYear
    ? formatDayMonth(startsAt, locale)
    : formatDayMonthYear(startsAt, locale, yearDigits);
  return `${firstDay}${RACE_DAYS_SEPARATOR}${lastDay}`;
}

const DAY_MS = 86_400_000;

export function countDaysUntil(target: Date, now: Date): number {
  return Math.max(0, Math.ceil((target.getTime() - now.getTime()) / DAY_MS));
}

export function formatEditionYear(startsAt: string | null, today: Date): string {
  return `${new Date(startsAt ?? today).getFullYear()}`;
}

const TWENTY_FOUR_HOUR_CYCLE = 'h23';

export function formatTimeOfDay(instant: Date, locale: string): string {
  return instant.toLocaleTimeString(locale, { hourCycle: TWENTY_FOUR_HOUR_CYCLE });
}

/**
 * @Blueprint utils-formatter
 * @BlueprintName Formatter Utilities Module
 * @BlueprintUsage Use for every number, date, and duration a screen shows, so no component formats a value inline.
 * @BlueprintDescription One exported function per display format, each returning a string and each taking whatever it needs as an argument, including the locale where the format depends on one. No function reads `navigator.language` or the i18n instance, so the module is deterministic and carries the full coverage gate, and a value that cannot be shown returns the named `EMPTY_VALUE` rather than an empty string a caller would have to test for.
 */
export function formatLoopDuration(durationMs: number): string {
  if (durationMs < 0) return EMPTY_VALUE;
  const totalSeconds = Math.floor(durationMs / MILLISECONDS_PER_SECOND);
  const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  return `${padTwoDigits(minutes)}:${padTwoDigits(seconds)}`;
}

export function formatPace(durationMs: number | null): string {
  const paceMs = durationMs ?? 0;
  if (paceMs <= 0) return EMPTY_VALUE;
  const totalSeconds = Math.floor(paceMs / MILLISECONDS_PER_SECOND);
  const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  return `${minutes}'${padTwoDigits(seconds)}"`;
}

export function formatLocaleKilometres(distanceMetres: number, locale: string): string {
  return (distanceMetres / METRES_PER_KILOMETRE).toLocaleString(locale, {
    minimumFractionDigits: DISTANCE_DECIMALS,
    maximumFractionDigits: DISTANCE_DECIMALS,
  });
}

const COVERED_DISTANCE_DIGITS = 1;

export function formatCoveredKilometres(
  loopDistanceMetres: number,
  fraction: number,
  locale: string,
): string {
  return ((loopDistanceMetres * fraction) / METRES_PER_KILOMETRE).toLocaleString(locale, {
    minimumFractionDigits: COVERED_DISTANCE_DIGITS,
    maximumFractionDigits: COVERED_DISTANCE_DIGITS,
  });
}

export function formatElevationMetres(elevationMetres: number): string {
  return `${Math.round(elevationMetres)}`;
}

export function formatKilobytes(sizeBytes: number): string {
  return (sizeBytes / BYTES_PER_KILOBYTE).toFixed(FILE_SIZE_DECIMALS);
}

export function formatPercent(fraction: number): string {
  return `${Math.round(fraction * PERCENT_SCALE)}`;
}

export function formatBibLabel(bib: number | null): string {
  if (bib === null) return EMPTY_VALUE;
  return buildRunnerBibLabel(bib);
}

export function formatLoopIndex(loopIndex: number): string {
  return padTwoDigits(loopIndex);
}
