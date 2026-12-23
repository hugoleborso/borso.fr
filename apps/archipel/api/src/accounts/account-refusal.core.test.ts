import { describe, expect, it } from 'vitest';
import { isAccountNotWritten, selectAccountRefusal } from './account-refusal.core';

// @FollowsBlueprint test-pure-unit
describe('selectAccountRefusal', () => {
  it.each([
    ['INVALID_EMAIL_OR_PASSWORD', 'sign-in-refused'],
    ['USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', 'email-taken'],
    ['INVALID_TOKEN', 'link-expired'],
    ['ID_TOKEN_NOT_SUPPORTED', 'google-unavailable'],
    ['AUTHENTICATION_FAILED', 'passkey-refused'],
    ['SESSION_REQUIRED', 'session-required'],
  ])('answers %s with the refusal the screen translates, %s', (code, refusal) => {
    expect(selectAccountRefusal(code)).toBe(refusal);
  });

  it('answers nothing for a code it does not know, so the failure reaches Sentry', () => {
    expect(selectAccountRefusal('INTERNAL_SERVER_ERROR')).toBeNull();
  });

  it('answers nothing when the failure carries no code', () => {
    expect(selectAccountRefusal(null)).toBeNull();
  });
});

describe('isAccountNotWritten', () => {
  it('reads the code Better Auth answers when the database refuses the new account', () => {
    expect(isAccountNotWritten('FAILED_TO_CREATE_USER')).toBe(true);
  });

  it.each(['USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', null])(
    'reads %s as another failure, which a second sign-up would only repeat',
    (code) => {
      expect(isAccountNotWritten(code)).toBe(false);
    },
  );
});
