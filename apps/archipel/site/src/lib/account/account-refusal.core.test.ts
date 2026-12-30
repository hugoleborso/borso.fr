import { describe, expect, it } from 'vitest';
import { ApiError } from '@borso/shared/http/api-failure';
import { selectRefusalKey } from './account-refusal.core';

function namedError(name: string): Error {
  const failure = new Error('closed');
  failure.name = name;
  return failure;
}

// @FollowsBlueprint test-pure-unit
describe('selectRefusalKey', () => {
  it.each([
    ['sign-in-refused', 'refusal.sign-in-refused'],
    ['email-taken', 'refusal.email-taken'],
    ['link-expired', 'refusal.link-expired'],
    ['passkey-refused', 'refusal.passkey-refused'],
    ['google-unavailable', 'refusal.google-unavailable'],
    ['session-required', 'refusal.session-required'],
    ['too-many-attempts', 'refusal.too-many-attempts'],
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
