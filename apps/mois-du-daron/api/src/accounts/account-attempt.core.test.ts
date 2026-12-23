import { describe, expect, it } from 'vitest';
import {
  buildAttemptBucketKey,
  deriveWindowFloor,
  isOverBudget,
  SIGN_IN_BUDGET,
  SIGN_UP_BUDGET,
} from './account-attempt.core';

// @FollowsBlueprint test-pure-unit
describe('the attempt budget of an account route', () => {
  it('lets the last attempt of the budget through and refuses the next one', () => {
    expect(isOverBudget(10, SIGN_IN_BUDGET)).toBe(false);
    expect(isOverBudget(11, SIGN_IN_BUDGET)).toBe(true);
    expect(isOverBudget(20, SIGN_UP_BUDGET)).toBe(false);
    expect(isOverBudget(21, SIGN_UP_BUDGET)).toBe(true);
  });

  it('keeps one bucket per route and per address, and never stores the address itself', () => {
    const signIn = buildAttemptBucketKey(SIGN_IN_BUDGET, '203.0.113.7');
    expect(signIn).toMatch(/^[0-9a-f]{64}$/u);
    expect(buildAttemptBucketKey(SIGN_IN_BUDGET, '203.0.113.7')).toBe(signIn);
    expect(buildAttemptBucketKey(SIGN_UP_BUDGET, '203.0.113.7')).not.toBe(signIn);
    expect(buildAttemptBucketKey(SIGN_IN_BUDGET, '203.0.113.8')).not.toBe(signIn);
  });

  it('separates the route from the address in the key', () => {
    const joined = { ...SIGN_IN_BUDGET, scope: 'sign-in2' };
    expect(buildAttemptBucketKey(joined, '03.0.113.7')).not.toBe(
      buildAttemptBucketKey(SIGN_IN_BUDGET, '203.0.113.7'),
    );
  });

  it('starts the window one window length before now', () => {
    const now = new Date('2026-12-21T10:00:00.000Z');
    expect(deriveWindowFloor(now, SIGN_IN_BUDGET).toISOString()).toBe('2026-12-21T09:45:00.000Z');
    expect(deriveWindowFloor(now, SIGN_UP_BUDGET).toISOString()).toBe('2026-12-21T09:00:00.000Z');
  });
});
