import { describe, expect, it } from 'vitest';
import {
  readCodelessRefusalCode,
  selectAccountHandlingRefusal,
} from './account-handling-error.core';

// @FollowsBlueprint test-pure-unit
describe('the refusal pragma answers for a Better Auth error code', () => {
  it.each([
    ['INVALID_USERNAME_OR_PASSWORD', 'invalid-credentials'],
    ['USERNAME_TOO_SHORT', 'invalid-credentials'],
    ['USERNAME_TOO_LONG', 'invalid-credentials'],
    ['INVALID_USERNAME', 'invalid-credentials'],
    ['PASSWORD_TOO_LONG', 'invalid-credentials'],
  ])('answers the sign-in form its one message for %s', (code, refusal) => {
    expect(selectAccountHandlingRefusal(code)).toBe(refusal);
  });

  it.each([
    ['INVALID_PASSWORD', 'invalid-password'],
    ['PASSWORD_TOO_SHORT', 'invalid-password'],
    ['CREDENTIAL_ACCOUNT_NOT_FOUND', 'unknown-member'],
  ])('answers the password change its message for %s', (code, refusal) => {
    expect(selectAccountHandlingRefusal(code)).toBe(refusal);
  });

  it.each([
    'CHALLENGE_NOT_FOUND',
    'PASSKEY_NOT_FOUND',
    'AUTHENTICATION_FAILED',
    'FAILED_TO_VERIFY_REGISTRATION',
    'YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY',
    'SESSION_REQUIRED',
    'VALIDATION_ERROR',
    'USER_NOT_FOUND',
  ])('answers every passkey failure as the one passkey message, here %s', (code) => {
    expect(selectAccountHandlingRefusal(code)).toBe('passkey-verification-failed');
  });

  it('answers nothing for a code it does not know, so the caller lets the error through', () => {
    expect(selectAccountHandlingRefusal('FAILED_TO_CREATE_SESSION')).toBeNull();
    expect(selectAccountHandlingRefusal('UNABLE_TO_CREATE_SESSION')).toBeNull();
    expect(selectAccountHandlingRefusal('toString')).toBeNull();
  });
});

describe('the code pragma reads from a Better Auth error that carries none', () => {
  it('reads the passkey sign-in of a member whose account is gone as USER_NOT_FOUND', () => {
    expect(readCodelessRefusalCode({ body: { message: 'User not found' } })).toBe('USER_NOT_FOUND');
  });

  it('reads nothing from another message or from an error with no body', () => {
    expect(readCodelessRefusalCode({ body: { message: 'Unable to create session' } })).toBeNull();
    expect(readCodelessRefusalCode(new Error('User not found'))).toBeNull();
  });
});
