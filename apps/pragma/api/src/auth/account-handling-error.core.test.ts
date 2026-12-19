import { describe, expect, it } from 'vitest';
import { readOAuthRefusalCode, selectAccountHandlingRefusal } from './account-handling-error.core';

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
  ])('answers every passkey failure as the one passkey message, here %s', (code) => {
    expect(selectAccountHandlingRefusal(code)).toBe('passkey-verification-failed');
  });

  it('answers nothing for a code it does not know, so the caller lets the error through', () => {
    expect(selectAccountHandlingRefusal('FAILED_TO_CREATE_SESSION')).toBeNull();
    expect(selectAccountHandlingRefusal('toString')).toBeNull();
  });
});

describe('the refusal an OAuth endpoint throws', () => {
  it('reads the OAuth error it names, as a tampered consent query throws it', () => {
    expect(readOAuthRefusalCode({ body: { error: 'invalid_signature' } })).toBe(
      'invalid_signature',
    );
  });

  it('reads nothing from any other error, so the caller lets it through', () => {
    expect(readOAuthRefusalCode(new Error('database down'))).toBeNull();
    expect(readOAuthRefusalCode({ body: { code: 'INVALID_PASSWORD' } })).toBeNull();
  });
});
