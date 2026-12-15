import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-error';
import { isPasswordChangeRequired, selectSignInErrorKey } from './sign-in-errors.core';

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

  it('names the reason the server gave for refusing an email and a password', () => {
    expect(selectSignInErrorKey(new ApiError(401, { reason: 'invalid-credentials' }))).toBe(
      'account.error.invalid-credentials',
    );
    expect(selectSignInErrorKey(new ApiError(429, { reason: 'too-many-attempts' }))).toBe(
      'account.error.too-many-attempts',
    );
    expect(selectSignInErrorKey(new ApiError(409, { reason: 'email-uses-google' }))).toBe(
      'account.error.email-uses-google',
    );
    expect(selectSignInErrorKey(new ApiError(409, { reason: 'email-uses-password' }))).toBe(
      'account.error.email-uses-password',
    );
    expect(selectSignInErrorKey(new ApiError(409, { reason: 'password-change-required' }))).toBe(
      'account.error.password-change-required',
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

describe('isPasswordChangeRequired', () => {
  it('reads the answer that asks the runner to choose a new password', () => {
    expect(
      isPasswordChangeRequired(new ApiError(409, { reason: 'password-change-required' })),
    ).toBe(true);
  });

  it('reads no other refusal, and no failure outside the API, as that answer', () => {
    expect(isPasswordChangeRequired(new ApiError(409, { reason: 'email-uses-google' }))).toBe(
      false,
    );
    expect(isPasswordChangeRequired(new Error('offline'))).toBe(false);
    expect(isPasswordChangeRequired(null)).toBe(false);
  });
});
