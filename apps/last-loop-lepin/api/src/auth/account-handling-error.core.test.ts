import { describe, expect, it } from 'vitest';
import { denialReasonForAccountHandlingCode } from './account-handling-error.core';

describe('denialReasonForAccountHandlingCode', () => {
  it.each([
    ['INVALID_EMAIL_OR_PASSWORD', 'invalid-credentials'],
    ['INVALID_EMAIL', 'invalid-credentials'],
    ['PASSWORD_TOO_LONG', 'invalid-credentials'],
    ['INVALID_TOKEN', 'invalid-token'],
    ['FAILED_TO_GET_USER_INFO', 'invalid-token'],
    ['USER_EMAIL_NOT_FOUND', 'invalid-token'],
    ['OAUTH_LINK_ERROR', 'invalid-token'],
    ['EMAIL_NOT_VERIFIED', 'email-unverified'],
    ['PROVIDER_NOT_FOUND', 'misconfigured'],
    ['ID_TOKEN_NOT_SUPPORTED', 'misconfigured'],
    ['EMAIL_PASSWORD_DISABLED', 'misconfigured'],
  ])('answers the reason the site already reads for %s', (code, reason) => {
    expect(denialReasonForAccountHandlingCode(code)).toBe(reason);
  });

  it('answers no reason for a code it does not know', () => {
    expect(denialReasonForAccountHandlingCode('SOMETHING_NEW')).toBeNull();
    expect(denialReasonForAccountHandlingCode('toString')).toBeNull();
  });
});
