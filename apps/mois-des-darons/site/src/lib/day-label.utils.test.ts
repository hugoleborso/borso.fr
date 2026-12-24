import { describe, expect, it } from 'vitest';
import {
  formatDayNumber,
  formatShortWeekdayName,
  formatWeekdayNameInitial,
  formatHour,
  formatHourOfDay,
  formatMonthDay,
  formatShortWeekday,
  formatWeekday,
  formatWeekdayInitial,
  formatWeekdayName,
} from './day-label.utils';

// @FollowsBlueprint test-pure-unit
describe('formatWeekday', () => {
  it('names the day of the week and its number, with a capital', () => {
    expect(formatWeekday('2027-01-17')).toBe('Dimanche 17');
  });
});

describe('formatMonthDay', () => {
  it('names the number and the month', () => {
    expect(formatMonthDay('2027-01-17')).toBe('17 janvier');
  });
});

describe('formatShortWeekday', () => {
  it('fits a day beside an hour', () => {
    expect(formatShortWeekday('2027-01-17')).toBe('dim. 17');
  });
});

describe('formatHour', () => {
  it('reads the hour of Paris on two digits', () => {
    expect(formatHour('2027-01-17T07:05:00.000Z')).toBe('08:05');
  });
});

describe('formatWeekdayInitial', () => {
  it('heads a column of the calendar', () => {
    expect(['2027-01-04', '2027-01-07', '2027-01-10'].map(formatWeekdayInitial)).toEqual([
      'L',
      'J',
      'D',
    ]);
  });
});

describe('formatWeekdayName', () => {
  it('names the seven days, 1 for Monday', () => {
    expect(['1', '2', '3', '4', '5', '6', '7'].map(formatWeekdayName)).toEqual([
      'lundi',
      'mardi',
      'mercredi',
      'jeudi',
      'vendredi',
      'samedi',
      'dimanche',
    ]);
  });
});

describe('shorter names of a day', () => {
  it('shortens a day of the week, down to its initial', () => {
    expect(['3', '6'].map(formatShortWeekdayName)).toEqual(['mer.', 'sam.']);
    expect(['3', '6'].map(formatWeekdayNameInitial)).toEqual(['M', 'S']);
  });

  it('keeps the number of a day of the month', () => {
    expect(['2027-01-05', '2027-01-31'].map(formatDayNumber)).toEqual(['5', '31']);
  });
});

describe('formatHourOfDay', () => {
  it('reads an hour with its unit', () => {
    expect(['0', '18'].map(formatHourOfDay)).toEqual(['0\u{202F}h', '18\u{202F}h']);
  });
});
