import { describe, expect, it } from 'vitest';
import {
  ApiError,
  readFailureCode,
  selectRefusalKey,
  UNKNOWN_FAILURE_CODE,
} from './account-refusal.core';

function namedError(name: string): Error {
  const failure = new Error('closed');
  failure.name = name;
  return failure;
}

// @FollowsBlueprint test-pure-unit
describe('readFailureCode', () => {
  it('reads the code the API wrote', () => {
    expect(readFailureCode({ error: 'email-taken' })).toBe('email-taken');
  });

  it('answers the unknown code for a body that is not a refusal', () => {
    expect(readFailureCode(null)).toBe(UNKNOWN_FAILURE_CODE);
    expect(readFailureCode({ message: 'boom' })).toBe(UNKNOWN_FAILURE_CODE);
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

describe('selectRefusalKey', () => {
  it.each([
    ['sign-in-refused', 'refusal.sign-in-refused'],
    ['email-taken', 'refusal.email-taken'],
    ['link-expired', 'refusal.link-expired'],
    ['passkey-refused', 'refusal.passkey-refused'],
    ['google-unavailable', 'refusal.google-unavailable'],
    ['session-required', 'refusal.session-required'],
    ['invalid-input', 'refusal.invalid-input'],
    ['game-not-found', 'refusal.unexpected'],
  ])('turns the API code %s into %s', (code, key) => {
    expect(selectRefusalKey(new ApiError(400, code))).toBe(key);
  });

  it('tells a closed passkey prompt apart from a refusal', () => {
    expect(selectRefusalKey(namedError('NotAllowedError'))).toBe('refusal.passkey-cancelled');
    expect(selectRefusalKey(namedError('AbortError'))).toBe('refusal.passkey-cancelled');
  });

  it('answers the generic sentence for anything else', () => {
    expect(selectRefusalKey(new Error('network down'))).toBe('refusal.unexpected');
    expect(selectRefusalKey('a string')).toBe('refusal.unexpected');
  });
});
