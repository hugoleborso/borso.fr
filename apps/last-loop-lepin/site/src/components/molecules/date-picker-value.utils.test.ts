import { CalendarDate, CalendarDateTime, Time } from '@internationalized/date';
import { describe, expect, it } from 'vitest';
import {
  readCalendarDate,
  selectPickerLocale,
  readCalendarDateTime,
  readTimeOfDay,
  writeCalendarDate,
  writeCalendarDateTime,
  writeTimeOfDay,
} from './date-picker-value.utils';

// @FollowsBlueprint test-pure-unit
describe('readCalendarDate', () => {
  it('reads the YYYY-MM-DD a birth date field exchanges', () => {
    expect(readCalendarDate('1990-03-07')).toEqual(new CalendarDate(1990, 3, 7));
  });

  it.each(['', 'not a date', '1990-13-40'])('answers null for %j', (text) => {
    expect(readCalendarDate(text)).toBeNull();
  });
});

describe('readCalendarDateTime', () => {
  it('reads the YYYY-MM-DDTHH:mm an edition schedule field exchanges', () => {
    expect(readCalendarDateTime('2027-05-01T06:00')).toEqual(
      new CalendarDateTime(2027, 5, 1, 6, 0),
    );
  });

  it('answers null for an empty field', () => {
    expect(readCalendarDateTime('')).toBeNull();
  });
});

describe('readTimeOfDay', () => {
  it('reads the HH:mm a punch correction exchanges', () => {
    expect(readTimeOfDay('07:48')).toEqual(new Time(7, 48));
  });

  it('answers null for an empty field', () => {
    expect(readTimeOfDay('')).toBeNull();
  });
});

describe('writeCalendarDate', () => {
  it('writes the date back as YYYY-MM-DD', () => {
    expect(writeCalendarDate(new CalendarDate(1990, 3, 7))).toBe('1990-03-07');
  });

  it('keeps only the day of a moment', () => {
    expect(writeCalendarDate(new CalendarDateTime(1990, 3, 7, 12, 30))).toBe('1990-03-07');
  });

  it('writes an empty field for a cleared date', () => {
    expect(writeCalendarDate(null)).toBe('');
  });
});

describe('writeCalendarDateTime', () => {
  it('writes the moment back as YYYY-MM-DDTHH:mm, without seconds', () => {
    expect(writeCalendarDateTime(new CalendarDateTime(2027, 5, 1, 6, 5, 30))).toBe(
      '2027-05-01T06:05',
    );
  });

  it('round-trips the value the form handed in', () => {
    expect(writeCalendarDateTime(readCalendarDateTime('2027-12-31T23:59'))).toBe(
      '2027-12-31T23:59',
    );
  });

  it('writes midnight for a day picked with no time yet', () => {
    expect(writeCalendarDateTime(new CalendarDate(2027, 5, 1))).toBe('2027-05-01T00:00');
  });

  it('writes an empty field for a cleared moment', () => {
    expect(writeCalendarDateTime(null)).toBe('');
  });
});

describe('writeTimeOfDay', () => {
  it('writes the time back as HH:mm on a 24 h clock', () => {
    expect(writeTimeOfDay(new Time(23, 9))).toBe('23:09');
  });

  it('writes an empty field for a cleared time', () => {
    expect(writeTimeOfDay(null)).toBe('');
  });
});

describe('selectPickerLocale', () => {
  it('reads English as British, day first and weeks from Monday', () => {
    expect(selectPickerLocale('en')).toBe('en-GB');
  });

  it('keeps any other language as it is', () => {
    expect(selectPickerLocale('fr')).toBe('fr');
  });
});
