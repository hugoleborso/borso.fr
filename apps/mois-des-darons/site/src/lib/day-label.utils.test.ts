import { describe, expect, it } from 'vitest';
import { formatMonthDay, formatWeekday } from './day-label.utils';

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
