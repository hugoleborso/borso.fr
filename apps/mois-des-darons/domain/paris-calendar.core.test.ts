import { describe, expect, it } from 'vitest';
import {
  listDaysThrough,
  selectMondayOfWeek,
  selectNextDay,
  selectParisDay,
} from './paris-calendar.core';

// @FollowsBlueprint test-pure-unit
describe('selectParisDay', () => {
  it('changes day at the Paris midnight in winter, one hour before the UTC one', () => {
    expect(selectParisDay(new Date('2027-01-04T22:59:59.999Z'))).toBe('2027-01-04');
    expect(selectParisDay(new Date('2027-01-04T23:00:00.000Z'))).toBe('2027-01-05');
  });

  it('changes day two hours before the UTC midnight in summer', () => {
    expect(selectParisDay(new Date('2026-07-14T21:59:59.999Z'))).toBe('2026-07-14');
    expect(selectParisDay(new Date('2026-07-14T22:00:00.000Z'))).toBe('2026-07-15');
  });
});

describe('selectMondayOfWeek', () => {
  it('keeps a Monday and brings the Sunday that ends the week back to it', () => {
    expect(selectMondayOfWeek('2027-01-04')).toBe('2027-01-04');
    expect(selectMondayOfWeek('2027-01-10')).toBe('2027-01-04');
    expect(selectMondayOfWeek('2027-01-11')).toBe('2027-01-11');
  });

  it('crosses the end of the year', () => {
    expect(selectMondayOfWeek('2027-01-01')).toBe('2026-12-28');
  });
});

describe('selectNextDay', () => {
  it('crosses the end of the month, and the days the clocks change', () => {
    expect(selectNextDay('2027-01-31')).toBe('2027-02-01');
    expect(selectNextDay('2027-03-28')).toBe('2027-03-29');
    expect(selectNextDay('2026-10-25')).toBe('2026-10-26');
  });
});

describe('listDaysThrough', () => {
  it('lists every day, the first and the last included', () => {
    expect(listDaysThrough('2027-01-30', '2027-02-01')).toEqual([
      '2027-01-30',
      '2027-01-31',
      '2027-02-01',
    ]);
    expect(listDaysThrough('2027-01-01', '2027-01-01')).toEqual(['2027-01-01']);
  });

  it('lists nothing when the last day comes before the first', () => {
    expect(listDaysThrough('2027-01-01', '2026-12-31')).toEqual([]);
  });
});
