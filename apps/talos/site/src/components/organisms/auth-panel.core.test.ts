import { describe, expect, it } from 'vitest';
import {
  canSubmitBootstrapCode,
  isCancelledPrompt,
  selectAuthErrorKey,
  selectAuthStep,
} from './auth-panel.core';

describe('selectAuthStep', () => {
  it('asks for the bootstrap code before the first passkey exists', () => {
    expect(selectAuthStep({ data: { registered: false } }, true)).toBe('register');
  });

  it('asks for the passkey once one is registered', () => {
    expect(selectAuthStep({ data: { registered: true } }, true)).toBe('sign-in');
  });

  it('offers nothing before the session is read, nor to a browser without passkeys', () => {
    expect(selectAuthStep({ data: undefined }, true)).toBeNull();
    expect(selectAuthStep({ data: { registered: true } }, false)).toBeNull();
  });
});

describe('isCancelledPrompt', () => {
  it.each(['NotAllowedError', 'AbortError'])('reads a %s as a dismissed prompt', (name) => {
    expect(isCancelledPrompt(Object.assign(new Error('dismissed'), { name }))).toBe(true);
  });

  it('reads nothing else as a dismissed prompt', () => {
    expect(isCancelledPrompt(new TypeError('Failed to fetch'))).toBe(false);
    expect(isCancelledPrompt({ name: 'NotAllowedError' })).toBe(false);
  });
});

describe('selectAuthErrorKey', () => {
  it('reads a dismissed prompt as a cancelled passkey', () => {
    expect(selectAuthErrorKey('prompt-cancelled')).toBe('auth.error.cancelled');
  });

  it('falls back when no answer came', () => {
    expect(selectAuthErrorKey('unanswered')).toBe('auth.error.generic');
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
    expect(canSubmitBootstrapCode(' 1234 ', false)).toBe(true);
    expect(canSubmitBootstrapCode('  ', false)).toBe(false);
  });

  it('is sent once', () => {
    expect(canSubmitBootstrapCode('1234', true)).toBe(false);
  });
});
