import { describe, expect, it } from 'vitest';
import { ApiError, readFailureCode, UNKNOWN_FAILURE_CODE } from './api-failure.core';

// @FollowsBlueprint test-pure-unit
describe('readFailureCode', () => {
  it('reads the error code the API sends', () => {
    expect(readFailureCode({ error: 'game-not-found' })).toBe('game-not-found');
  });

  it('falls back to the unknown code for a body of another shape', () => {
    expect(readFailureCode('<html>')).toBe(UNKNOWN_FAILURE_CODE);
  });
});

describe('ApiError', () => {
  it('keeps the status and the code', () => {
    const failure = new ApiError(409, 'email-taken');
    expect([failure.name, failure.status, failure.code, failure.message]).toEqual([
      'ApiError',
      409,
      'email-taken',
      'email-taken',
    ]);
  });
});
