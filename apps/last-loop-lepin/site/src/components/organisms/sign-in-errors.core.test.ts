import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-error';
import { selectSignInErrorKey } from './sign-in-errors.core';

describe('selectSignInErrorKey', () => {
  it('names the reason the server gave for refusing the Google token', () => {
    expect(selectSignInErrorKey(new ApiError(401, { reason: 'invalid-token' }))).toBe(
      'account.error.invalid-token',
    );
    expect(selectSignInErrorKey(new ApiError(403, { reason: 'email-unverified' }))).toBe(
      'account.error.email-unverified',
    );
    expect(selectSignInErrorKey(new ApiError(500, { reason: 'misconfigured' }))).toBe(
      'account.error.misconfigured',
    );
  });

  it('falls back to a generic failure for an unknown body or a network error', () => {
    expect(selectSignInErrorKey(new ApiError(502, null))).toBe('account.error.sign-in-failed');
    expect(selectSignInErrorKey(new Error('offline'))).toBe('account.error.sign-in-failed');
  });

  it('trusts a refusal reason only from an API answer', () => {
    expect(selectSignInErrorKey({ body: { reason: 'invalid-token' } })).toBe(
      'account.error.sign-in-failed',
    );
  });
});
