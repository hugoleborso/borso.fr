import { describe, expect, it } from 'vitest';
import { canSubmitBootstrapCode, selectAuthErrorKey, selectAuthStep } from './auth-panel.core';

describe('selectAuthStep', () => {
  it('asks for the bootstrap code before the first passkey exists', () => {
    expect(selectAuthStep(false)).toBe('register');
  });

  it('asks for the passkey once one is registered', () => {
    expect(selectAuthStep(true)).toBe('sign-in');
  });
});

describe('selectAuthErrorKey', () => {
  it('reads no API failure as a cancelled ceremony', () => {
    expect(selectAuthErrorKey(null)).toBe('auth.error.cancelled');
  });

  it.each([400, 401])('reads a %i on the registration options as a wrong start code', (status) => {
    expect(selectAuthErrorKey({ request: 'registration-options', status })).toBe('auth.error.code');
  });

  it.each([400, 401])('reads a %i on a passkey request as a refused passkey', (status) => {
    expect(selectAuthErrorKey({ request: 'passkey', status })).toBe('auth.error.refused');
  });

  it.each([403, 429, 500])('falls back for a %i on either request', (status) => {
    expect(selectAuthErrorKey({ request: 'registration-options', status })).toBe(
      'auth.error.generic',
    );
    expect(selectAuthErrorKey({ request: 'passkey', status })).toBe('auth.error.generic');
  });
});

describe('canSubmitBootstrapCode', () => {
  it('needs a code that is not blank', () => {
    expect(canSubmitBootstrapCode(' 1234 ')).toBe(true);
    expect(canSubmitBootstrapCode('  ')).toBe(false);
  });
});
