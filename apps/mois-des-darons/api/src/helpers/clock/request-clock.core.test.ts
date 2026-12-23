import { describe, expect, it } from 'vitest';
import { composeClockCookie, selectRequestNow } from './request-clock.core';

const REAL_NOW = new Date('2026-12-23T10:00:00.000Z');
const WANTED_NOW = new Date('2027-01-15T08:30:00.000Z');

function selectNow(clockCookie: string, isTestClockAllowed = true): string {
  return selectRequestNow({ isTestClockAllowed, clockCookie, realNow: REAL_NOW }).toISOString();
}

// @FollowsBlueprint test-pure-unit
describe('selectRequestNow', () => {
  it('moves the clock to the instant a tester asked for, ahead or behind', () => {
    expect(selectNow(composeClockCookie(WANTED_NOW, REAL_NOW))).toBe(WANTED_NOW.toISOString());
    const past = new Date('2026-12-01T00:00:00.000Z');
    expect(selectNow(composeClockCookie(past, REAL_NOW))).toBe(past.toISOString());
  });

  it('keeps the moved clock running', () => {
    const later = new Date(REAL_NOW.getTime() + 5_000);
    const now = selectRequestNow({
      isTestClockAllowed: true,
      clockCookie: composeClockCookie(WANTED_NOW, REAL_NOW),
      realNow: later,
    });
    expect(now.toISOString()).toBe('2027-01-15T08:30:05.000Z');
  });

  it('ignores the cookie where the test clock is not allowed', () => {
    expect(selectNow(composeClockCookie(WANTED_NOW, REAL_NOW), false)).toBe(REAL_NOW.toISOString());
  });

  it.each(['', 'tomorrow', '12h', 'x12', '1.5', '1'.repeat(14)])(
    'reads the real clock when the cookie holds "%s"',
    (clockCookie) => {
      expect(selectNow(clockCookie)).toBe(REAL_NOW.toISOString());
    },
  );
});
