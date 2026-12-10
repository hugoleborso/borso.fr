import { describe, expect, it } from 'vitest';
import {
  ATTEMPT_BUDGETS,
  AUTHENTICATION_BUDGET,
  isRateLimited,
  selectAttemptKey,
  windowFloorFor,
} from './rate-limit.utils';

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;
const NOW = 1_700_000_000_000;

describe('windowFloorFor', () => {
  it('is one window before now, so a bucket that started there has expired', () => {
    expect(windowFloorFor(new Date(NOW), AUTHENTICATION_BUDGET)).toEqual(
      new Date(NOW - FIFTEEN_MINUTES),
    );
  });
});

describe('isRateLimited', () => {
  it('lets the tenth attempt through and stops the eleventh', () => {
    expect(isRateLimited({ attempts: 10, windowStartedAt: NOW }, AUTHENTICATION_BUDGET)).toBe(
      false,
    );
    expect(isRateLimited({ attempts: 11, windowStartedAt: NOW }, AUTHENTICATION_BUDGET)).toBe(true);
  });
});

describe('the client registration budget', () => {
  it('allows ten registrations an hour', () => {
    expect(ATTEMPT_BUDGETS['client-registration']).toEqual({ maxAttempts: 10, windowMs: ONE_HOUR });
    expect(ATTEMPT_BUDGETS.authentication).toBe(AUTHENTICATION_BUDGET);
  });
});

describe('selectAttemptKey', () => {
  it('keeps the bare address hash for sign-in and prefixes every other purpose', () => {
    expect(selectAttemptKey('abc', 'authentication')).toBe('abc');
    expect(selectAttemptKey('abc', 'client-registration')).toBe('client-registration:abc');
  });
});
