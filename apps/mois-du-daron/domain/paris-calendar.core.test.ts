import { describe, expect, it } from 'vitest';
import { selectMondayOfWeek, selectParisDay } from './paris-calendar.core';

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
