import { describe, expect, it } from 'vitest';
import { selectTalosErrorForAccountHandlingCode } from './account-handling-error.core';

// @FollowsBlueprint test-pure-unit
describe('selectTalosErrorForAccountHandlingCode', () => {
  it.each([
    'CHALLENGE_NOT_FOUND',
    'PASSKEY_NOT_FOUND',
    'AUTHENTICATION_FAILED',
    'FAILED_TO_VERIFY_REGISTRATION',
    'YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY',
    'SESSION_REQUIRED',
    'VALIDATION_ERROR',
  ])('shows the passkey refusal the site already reads for %s', (code) => {
    expect(selectTalosErrorForAccountHandlingCode(code)).toBe('passkey-verification-failed');
  });

  it('leaves a code it does not know, or no code at all, to the caller', () => {
    expect(selectTalosErrorForAccountHandlingCode('UNABLE_TO_CREATE_SESSION')).toBeNull();
    expect(selectTalosErrorForAccountHandlingCode('toString')).toBeNull();
    expect(selectTalosErrorForAccountHandlingCode(null)).toBeNull();
  });
});
