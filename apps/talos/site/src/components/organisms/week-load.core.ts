import type { Weather } from '@domain/weather.core';
import type { ParseKeys } from 'i18next';

const FULL_DAY_MEETING_HOURS = 8;
const NO_MEETING_HOURS = 0;
const HOURS_FRACTION_DIGITS = 1;

const VERDICT_LABEL_KEY = {
  light: 'today.week.verdict.light',
  normal: 'today.week.verdict.normal',
  busy: 'today.week.verdict.busy',
} as const satisfies Record<string, ParseKeys>;

export type WeekVerdictName = keyof typeof VERDICT_LABEL_KEY;

const LOAD_LABEL_KEY: Readonly<Record<Weather, ParseKeys>> = {
  green: 'today.week.load.green',
  orange: 'today.week.load.orange',
  red: 'today.week.load.red',
};

const UNKNOWN_LOAD_LABEL_KEY: ParseKeys = 'today.week.load.unknown';

export interface HoursLabel {
  readonly key: ParseKeys;
  readonly hours: string;
}

// @FollowsBlueprint core-view-projection
export function selectBarFillRatio(meetingHours: number): number {
  return Math.min(meetingHours / FULL_DAY_MEETING_HOURS, 1);
}

export function selectVerdictLabelKey(verdict: WeekVerdictName): ParseKeys {
  return VERDICT_LABEL_KEY[verdict];
}

export function selectLoadLabelKey(load: Weather | null): ParseKeys {
  return load === null ? UNKNOWN_LOAD_LABEL_KEY : LOAD_LABEL_KEY[load];
}

function formatHours(meetingHours: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: HOURS_FRACTION_DIGITS }).format(
    meetingHours,
  );
}

export function describeMeetingHours(meetingHours: number, locale: string): HoursLabel {
  return {
    key:
      meetingHours === NO_MEETING_HOURS
        ? 'today.week.day.no-meeting'
        : 'today.week.day.meeting-hours',
    hours: formatHours(meetingHours, locale),
  };
}

export function describeColumnHours(meetingHours: number, locale: string): HoursLabel {
  return {
    key:
      meetingHours === NO_MEETING_HOURS ? 'today.week.column.no-hours' : 'today.week.column.hours',
    hours: formatHours(meetingHours, locale),
  };
}
