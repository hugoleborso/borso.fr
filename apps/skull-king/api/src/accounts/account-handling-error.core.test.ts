import { describe, expect, it } from 'vitest';
import { describeSignInRefusal, selectPasskeyRefusal } from './account-handling-error.core';

const PASSKEY_REFUSALS = [
  'CHALLENGE_NOT_FOUND',
  'FAILED_TO_VERIFY_REGISTRATION',
  'PASSKEY_NOT_FOUND',
  'AUTHENTICATION_FAILED',
  'RESOLVED_USER_INVALID',
  'YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY',
  'SESSION_REQUIRED',
  'VALIDATION_ERROR',
] as const;

// @FollowsBlueprint test-pure-unit
describe('selectPasskeyRefusal', () => {
  it.each(PASSKEY_REFUSALS)(
    'answers %s with the refusal the site already reads',
    (accountHandlingCode) => {
      expect(selectPasskeyRefusal(accountHandlingCode)).toBe('passkey-not-verified');
    },
  );

  it('leaves a failure that is no refusal to fail the request', () => {
    expect(selectPasskeyRefusal(null)).toBeNull();
    expect(selectPasskeyRefusal('UNABLE_TO_CREATE_SESSION')).toBeNull();
    expect(selectPasskeyRefusal('constructor')).toBeNull();
  });
});

describe('describeSignInRefusal', () => {
  it('names the method and whether the passkey was copied at the switch', () => {
    expect(describeSignInRefusal(true)).toEqual({
      'account.sign_in_failed': 'passkey',
      'account.credential_copied': true,
    });
    expect(describeSignInRefusal(false)).toEqual({
      'account.sign_in_failed': 'passkey',
      'account.credential_copied': false,
    });
  });
});
