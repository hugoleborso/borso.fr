import {
  type CalendarDate,
  type CalendarDateTime,
  type DateValue,
  type Time,
  parseDate,
  parseDateTime,
  parseTime,
  toCalendarDate,
  toCalendarDateTime,
} from '@internationalized/date';

const TWO_DIGITS = 2;
const EMPTY_FIELD = '';

interface HourMinute {
  readonly hour: number;
  readonly minute: number;
}

function readOrNull<TValue>(read: () => TValue): TValue | null {
  try {
    return read();
  } catch {
    return null;
  }
}

function padTwoDigits(value: number): string {
  return `${value}`.padStart(TWO_DIGITS, '0');
}

function writeHourMinute(value: HourMinute): string {
  return `${padTwoDigits(value.hour)}:${padTwoDigits(value.minute)}`;
}

// @FollowsBlueprint utils-pure-module
export function readCalendarDate(text: string): CalendarDate | null {
  return readOrNull(() => parseDate(text));
}

export function readCalendarDateTime(text: string): CalendarDateTime | null {
  return readOrNull(() => parseDateTime(text));
}

export function readTimeOfDay(text: string): Time | null {
  return readOrNull(() => parseTime(text));
}

export function writeCalendarDate(value: DateValue | null): string {
  if (value === null) return EMPTY_FIELD;
  return toCalendarDate(value).toString();
}

export function writeCalendarDateTime(value: DateValue | null): string {
  if (value === null) return EMPTY_FIELD;
  const moment = toCalendarDateTime(value);
  return `${toCalendarDate(moment).toString()}T${writeHourMinute(moment)}`;
}

export function writeTimeOfDay(value: Time | null): string {
  if (value === null) return EMPTY_FIELD;
  return writeHourMinute(value);
}

const PICKER_LOCALE_BY_LANGUAGE: Readonly<Record<string, string>> = { en: 'en-GB' };

export function selectPickerLocale(language: string): string {
  return PICKER_LOCALE_BY_LANGUAGE[language] ?? language;
}
