import { describe, expect, it } from 'vitest';
import { isLimitReached, selectPeriodKey } from './task-limit.core';

const LAST_INSTANT_OF_SUNDAY = new Date('2027-01-10T22:59:59.999Z');
const FIRST_INSTANT_OF_MONDAY = new Date('2027-01-10T23:00:00.000Z');

// @FollowsBlueprint test-pure-unit
describe('selectPeriodKey', () => {
  it('gives a once-only task one period for the whole competition', () => {
    expect(selectPeriodKey('once', new Date('2027-01-01T08:00:00Z'))).toBe('competition');
    expect(selectPeriodKey('once', new Date('2027-01-31T08:00:00Z'))).toBe('competition');
  });

  it('opens a new daily period at the Paris midnight', () => {
    expect(selectPeriodKey('daily', LAST_INSTANT_OF_SUNDAY)).toBe('2027-01-10');
    expect(selectPeriodKey('daily', FIRST_INSTANT_OF_MONDAY)).toBe('2027-01-11');
  });

  it('opens a new weekly period on Monday at the Paris midnight', () => {
    expect(selectPeriodKey('weekly', new Date('2027-01-04T08:00:00Z'))).toBe('2027-01-04');
    expect(selectPeriodKey('weekly', LAST_INSTANT_OF_SUNDAY)).toBe('2027-01-04');
    expect(selectPeriodKey('weekly', FIRST_INSTANT_OF_MONDAY)).toBe('2027-01-11');
  });

  it('gives an unlimited task no period to count in', () => {
    expect(selectPeriodKey('unlimited', new Date('2027-01-04T08:00:00Z'))).toBeNull();
  });
});

describe('isLimitReached', () => {
  it('lets the first declaration of any limit through', () => {
    expect(isLimitReached('once', [], FIRST_INSTANT_OF_MONDAY)).toBe(false);
  });

  it('counts a declaration of the same period and forgets one of an earlier period', () => {
    expect(isLimitReached('daily', [FIRST_INSTANT_OF_MONDAY], FIRST_INSTANT_OF_MONDAY)).toBe(true);
    expect(isLimitReached('daily', [LAST_INSTANT_OF_SUNDAY], FIRST_INSTANT_OF_MONDAY)).toBe(false);
  });

  it('finds the declaration of this period among the earlier ones', () => {
    const declarations = [LAST_INSTANT_OF_SUNDAY, FIRST_INSTANT_OF_MONDAY];
    expect(isLimitReached('weekly', declarations, FIRST_INSTANT_OF_MONDAY)).toBe(true);
  });

  it('never stops an unlimited task', () => {
    expect(isLimitReached('unlimited', [FIRST_INSTANT_OF_MONDAY], FIRST_INSTANT_OF_MONDAY)).toBe(
      false,
    );
  });
});
