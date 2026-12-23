import { ApiError } from '../lib/api.client';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_POST_LOGIN_PATH,
  SAID_WHEN_RECOVERY_REFUSED,
  SAID_WHEN_SIGN_IN_REFUSED,
  selectPostLoginPath,
  selectRecoveryRefusalKey,
  selectSignInRefusalKey,
} from './login.core';

// @FollowsBlueprint test-pure-unit
describe('selectPostLoginPath', () => {
  it('returns the page the guard bounced the visitor from', () => {
    expect(selectPostLoginPath({ from: '/bars' })).toBe('/bars');
  });

  it('keeps the query string of the page the guard bounced the visitor from', () => {
    const consentAddress = '/oauth/consent?client_id=abc&state=xyz';
    expect(selectPostLoginPath({ from: consentAddress })).toBe(consentAddress);
  });

  it('opens Home when the state carries no origin', () => {
    expect(selectPostLoginPath({})).toBe('/app');
  });

  it('opens Home for an unusable state', () => {
    expect(selectPostLoginPath(null)).toBe(DEFAULT_POST_LOGIN_PATH);
    expect(selectPostLoginPath({ from: 42 })).toBe(DEFAULT_POST_LOGIN_PATH);
  });
});

const UNPLANNED = [null, new Error('offline'), new ApiError(500, 'login 500', null)];

describe('selectSignInRefusalKey', () => {
  it.each([
    [429, 'auth.rateLimited'],
    [401, 'auth.invalidPassword'],
    [503, 'auth.notBootstrapped'],
  ])('names the failure the sign-in flow plans for on a %i', (status, key) => {
    const refusal = new ApiError(status, 'login', null);
    expect(selectSignInRefusalKey(refusal)).toBe(key);
    expect(SAID_WHEN_SIGN_IN_REFUSED.isSaidByScreen(refusal)).toBe(true);
  });

  it.each(UNPLANNED)('has no words of its own for %s', (error) => {
    expect(selectSignInRefusalKey(error)).toBeNull();
    expect(SAID_WHEN_SIGN_IN_REFUSED.isSaidByScreen(error)).toBe(false);
  });
});

describe('selectRecoveryRefusalKey', () => {
  it.each([
    [429, 'auth.recoveryRateLimited'],
    [401, 'auth.invalidRecovery'],
    [503, 'auth.notBootstrapped'],
  ])('names the failure the recovery flow plans for on a %i', (status, key) => {
    const refusal = new ApiError(status, 'recover', null);
    expect(selectRecoveryRefusalKey(refusal)).toBe(key);
    expect(SAID_WHEN_RECOVERY_REFUSED.isSaidByScreen(refusal)).toBe(true);
  });

  it.each(UNPLANNED)('leaves %s to the notice', (error) => {
    expect(selectRecoveryRefusalKey(error)).toBeNull();
    expect(SAID_WHEN_RECOVERY_REFUSED.isSaidByScreen(error)).toBe(false);
  });
});
