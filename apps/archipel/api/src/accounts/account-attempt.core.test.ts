import { describe, expect, it } from 'vitest';
import {
  isOverBudget,
  PASSWORD_RESET_REQUEST_BUDGET,
  readAttemptBucketKey,
  readWindowFloor,
  SIGN_IN_BUDGET,
  SIGN_UP_BUDGET,
} from './account-attempt.core';

describe('the attempt budget of an account route', () => {
  it('lets the last attempt of the budget through and refuses the next one', () => {
    expect(isOverBudget(SIGN_IN_BUDGET.maxAttempts, SIGN_IN_BUDGET)).toBe(false);
    expect(isOverBudget(SIGN_IN_BUDGET.maxAttempts + 1, SIGN_IN_BUDGET)).toBe(true);
  });

  it('keeps one bucket per route and per address, and never stores the address itself', () => {
    const signIn = readAttemptBucketKey(SIGN_IN_BUDGET, '203.0.113.7');
    expect(signIn).toMatch(/^[0-9a-f]{64}$/u);
    expect(signIn).not.toContain('203.0.113.7');
    expect(readAttemptBucketKey(SIGN_IN_BUDGET, '203.0.113.7')).toBe(signIn);
    expect(readAttemptBucketKey(SIGN_UP_BUDGET, '203.0.113.7')).not.toBe(signIn);
    expect(readAttemptBucketKey(PASSWORD_RESET_REQUEST_BUDGET, '203.0.113.7')).not.toBe(signIn);
    expect(readAttemptBucketKey(SIGN_IN_BUDGET, '203.0.113.8')).not.toBe(signIn);
  });

  it('starts the window one window length before now', () => {
    const now = new Date('2026-12-21T10:00:00.000Z');
    expect(readWindowFloor(now, SIGN_IN_BUDGET).toISOString()).toBe('2026-12-21T09:45:00.000Z');
    expect(readWindowFloor(now, SIGN_UP_BUDGET).toISOString()).toBe('2026-12-21T09:00:00.000Z');
  });
});
