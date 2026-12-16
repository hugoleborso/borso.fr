import { describe, expect, it } from 'vitest';
import {
  NATIVE_CALENDAR_ICON,
  NATIVE_CALENDAR_LABEL_KEY,
  selectNativeCalendar,
} from './calendar-choice.core';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15';
const IPAD_AS_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0';
const LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0';

// @FollowsBlueprint test-pure-unit
describe('the native calendar offered beside Google Calendar', () => {
  it('offers Apple Calendar on an iPhone, an iPad and a Mac', () => {
    expect(selectNativeCalendar(IPHONE, 5)).toBe('apple');
    expect(selectNativeCalendar(IPAD_AS_MAC, 5)).toBe('apple');
    expect(selectNativeCalendar(IPAD_AS_MAC, 0)).toBe('apple');
  });

  it('offers Outlook on Windows and the phone calendar on Android', () => {
    expect(selectNativeCalendar(WINDOWS, 0)).toBe('outlook');
    expect(selectNativeCalendar(ANDROID, 5)).toBe('phone');
  });

  it('offers another calendar on a device it cannot name a calendar for', () => {
    expect(selectNativeCalendar(LINUX, 0)).toBe('other');
    expect(selectNativeCalendar('', 0)).toBe('other');
  });

  it('draws the Apple logo for Apple Calendar and a calendar for every other one', () => {
    expect(NATIVE_CALENDAR_ICON).toStrictEqual({
      apple: 'apple',
      outlook: 'calendar',
      phone: 'calendar',
      other: 'calendar',
    });
  });

  it('names each native calendar with its own translation', () => {
    expect(NATIVE_CALENDAR_LABEL_KEY).toStrictEqual({
      apple: 'concerts.nativeCalendar.apple',
      outlook: 'concerts.nativeCalendar.outlook',
      phone: 'concerts.nativeCalendar.phone',
      other: 'concerts.nativeCalendar.other',
    });
  });
});
