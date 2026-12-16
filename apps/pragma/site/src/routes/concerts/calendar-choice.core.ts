/** @Feature concert-registrations */

import type { IconName } from '../../components/atoms/Icon';
import { guessDeviceName } from '../../lib/device.utils';

export type NativeCalendar = 'apple' | 'outlook' | 'phone' | 'file';

const NATIVE_CALENDAR_BY_DEVICE: ReadonlyMap<string | null, NativeCalendar> = new Map([
  ['iPhone', 'apple'],
  ['iPad', 'apple'],
  ['iPod', 'apple'],
  ['Mac', 'apple'],
  ['Windows', 'outlook'],
  ['Android', 'phone'],
]);
const FALLBACK_NATIVE_CALENDAR: NativeCalendar = 'file';

// @FollowsBlueprint core-decision
export function selectNativeCalendar(userAgent: string, maxTouchPoints: number): NativeCalendar {
  return (
    NATIVE_CALENDAR_BY_DEVICE.get(guessDeviceName(userAgent, maxTouchPoints)) ??
    FALLBACK_NATIVE_CALENDAR
  );
}

export const NATIVE_CALENDAR_ICON = {
  apple: 'apple',
  outlook: 'calendar',
  phone: 'calendar',
  file: 'download',
} as const satisfies Readonly<Record<NativeCalendar, IconName>>;

export const NATIVE_CALENDAR_LABEL_KEY = {
  apple: 'concerts.nativeCalendar.apple',
  outlook: 'concerts.nativeCalendar.outlook',
  phone: 'concerts.nativeCalendar.phone',
  file: 'concerts.nativeCalendar.file',
} as const satisfies Readonly<Record<NativeCalendar, string>>;
