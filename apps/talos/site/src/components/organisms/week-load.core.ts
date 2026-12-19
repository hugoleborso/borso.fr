import type { Weather } from '@domain/weather.core';
import type { ParseKeys } from 'i18next';
import type { ChipTone } from '../atoms/chip.variants';
import type { WeekEveningKind } from '../../lib/queries/week-load.queries';
import type { AgendaMeanderTone } from './today-agenda.core';

const FULL_DAY_HOURS = 8;
const NO_MINUTES = 0;
const MINUTES_PER_HOUR = 60;
const MINUTES_DIGITS = 2;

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

const LOAD_RING_CLASS: Readonly<Record<Weather, string>> = {
  green: 'border-weather-green',
  orange: 'border-weather-orange',
  red: 'border-weather-red',
};

const UNKNOWN_LOAD_RING_CLASS = 'border-line-strong';

export interface EveningTag {
  readonly labelKey: ParseKeys;
  readonly tone: ChipTone;
}

const EVENING_TAG: Readonly<Record<WeekEveningKind, EveningTag>> = {
  block: { labelKey: 'today.week.evening-kind.block', tone: 'dashed' },
  meeting: { labelKey: 'today.week.evening-kind.meeting', tone: 'strong' },
};

export interface DurationLabel {
  readonly key: ParseKeys;
  readonly values: { readonly hours: string; readonly minutes: string };
}

export interface TrackShares {
  readonly filled: number;
  readonly pending: number;
}

// @FollowsBlueprint core-view-projection
export function deriveTrackShares(meetingHours: number, hoursToConfirm: number): TrackShares {
  const filled = Math.min(meetingHours / FULL_DAY_HOURS, 1);
  return { filled, pending: Math.min(hoursToConfirm / FULL_DAY_HOURS, 1 - filled) };
}

export function selectVerdictLabelKey(verdict: WeekVerdictName): ParseKeys {
  return VERDICT_LABEL_KEY[verdict];
}

export function selectLoadLabelKey(load: Weather | null): ParseKeys {
  return load === null ? UNKNOWN_LOAD_LABEL_KEY : LOAD_LABEL_KEY[load];
}

export function selectLoadRingClass(load: Weather | null): string {
  return load === null ? UNKNOWN_LOAD_RING_CLASS : LOAD_RING_CLASS[load];
}

export function selectDayTone(date: string, today: string): AgendaMeanderTone {
  return date === today ? 'now' : 'ahead';
}

export function selectEveningTag(
  evening: string | null,
  eveningKind: WeekEveningKind | null,
): EveningTag | null {
  return evening === null || eveningKind === null ? null : EVENING_TAG[eveningKind];
}

export function describeDuration(hours: number): DurationLabel | null {
  const totalMinutes = Math.round(hours * MINUTES_PER_HOUR);
  if (totalMinutes <= NO_MINUTES) return null;
  const minutes = totalMinutes % MINUTES_PER_HOUR;
  return {
    key:
      minutes === 0 ? 'today.week.duration.whole-hours' : 'today.week.duration.hours-and-minutes',
    values: {
      hours: String(Math.floor(totalMinutes / MINUTES_PER_HOUR)),
      minutes: String(minutes).padStart(MINUTES_DIGITS, '0'),
    },
  };
}

export function joinPresentParts(parts: readonly (string | null)[], separator: string): string {
  return parts.filter((part) => part !== null).join(separator);
}
