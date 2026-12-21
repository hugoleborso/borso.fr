import { describe, expect, it } from 'vitest';
import {
  readOAuthQuery,
  selectApprovalErrorKey,
  selectConsentView,
  selectRefusalKey,
} from './consent-panel.core';

// @FollowsBlueprint test-pure-unit
describe('readOAuthQuery', () => {
  it('keeps the whole signed query of the address, without its question mark', () => {
    expect(readOAuthQuery('?client_id=c-1&scope=talos%20offline_access&exp=1&sig=abc')).toBe(
      'client_id=c-1&scope=talos%20offline_access&exp=1&sig=abc',
    );
  });

  it('reads an address without parameters as an empty query', () => {
    expect(readOAuthQuery('')).toBe('');
  });
});

describe('selectRefusalKey', () => {
  it.each([
    ['?error=invalid_client', 'consent.error.invalid-client'],
    ['?error=invalid_redirect_uri', 'consent.error.invalid-redirect-uri'],
    ['?error=invalid_request', 'consent.invalid'],
    ['?error=constructor', 'consent.invalid'],
  ] as const)('reads %s as %s', (search, key) => {
    expect(selectRefusalKey(search)).toBe(key);
  });

  it('reads an address without an error as no refusal', () => {
    expect(selectRefusalKey('?client_id=c-1')).toBeNull();
  });
});

const SETTLED = { isRefused: false, isPending: false, failureStatus: undefined, isApproved: false };

describe('selectConsentView', () => {
  it.each([
    [{ ...SETTLED, isPending: true }, 'loading'],
    [{ ...SETTLED, failureStatus: 400 }, 'invalid'],
    [{ ...SETTLED, failureStatus: 499 }, 'invalid'],
    [{ ...SETTLED, failureStatus: 500 }, 'unreachable'],
    [{ ...SETTLED, failureStatus: 503 }, 'unreachable'],
    [{ ...SETTLED, failureStatus: null }, 'unreachable'],
    [SETTLED, 'ready'],
    [{ ...SETTLED, isApproved: true }, 'leaving'],
    [{ ...SETTLED, isPending: true, isApproved: true }, 'leaving'],
    [{ ...SETTLED, isRefused: true, isPending: true }, 'refused'],
    [{ ...SETTLED, isRefused: true, isApproved: true }, 'refused'],
  ] as const)('shows %o as %s', (progress, view) => {
    expect(selectConsentView(progress)).toBe(view);
  });
});

describe('selectApprovalErrorKey', () => {
  it.each([
    ['a cancelled passkey prompt', 'passkey-cancelled', 'auth.error.cancelled'],
    ['a dropped connection', 'unreachable', 'consent.unreachable'],
    ['a server failure', 500, 'consent.unreachable'],
    ['a refused assertion', 401, 'auth.error.refused'],
  ] as const)('names %s', (_label, failure, key) => {
    expect(selectApprovalErrorKey(failure)).toBe(key);
  });
});
