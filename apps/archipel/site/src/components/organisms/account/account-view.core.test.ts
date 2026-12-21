import { describe, expect, it } from 'vitest';
import {
  isEmailRefused,
  type AccountViewInput,
  readAccountLink,
  readTextField,
  selectAccountView,
  selectProfileChoices,
} from './account-view.core';

const SIGNED_OUT: AccountViewInput = {
  link: null,
  readStatus: 'success',
  isGuest: null,
  panel: 'sign-in',
};

// @FollowsBlueprint test-pure-unit
describe('readAccountLink', () => {
  it('reads the verification and the reset token from the address', () => {
    expect(readAccountLink('?verify=abc')).toEqual({ kind: 'verify', token: 'abc' });
    expect(readAccountLink('?reset=xyz&other=1')).toEqual({ kind: 'reset', token: 'xyz' });
  });

  it('ignores an address with no token or an empty one', () => {
    expect(readAccountLink('')).toBeNull();
    expect(readAccountLink('?verify=')).toBeNull();
  });
});

describe('selectAccountView', () => {
  it('opens the link a player followed before anything else', () => {
    expect(
      selectAccountView({
        ...SIGNED_OUT,
        readStatus: 'pending',
        link: { kind: 'verify', token: 't' },
      }),
    ).toBe('confirm-email');
    expect(selectAccountView({ ...SIGNED_OUT, link: { kind: 'reset', token: 't' } })).toBe(
      'new-password',
    );
  });

  it('waits, then says when the account could not be read', () => {
    expect(selectAccountView({ ...SIGNED_OUT, readStatus: 'pending' })).toBe('loading');
    expect(selectAccountView({ ...SIGNED_OUT, readStatus: 'error' })).toBe('unreachable');
  });

  it('shows the profile to a kept account and the chosen panel to a guest or a stranger', () => {
    expect(selectAccountView({ ...SIGNED_OUT, isGuest: false })).toBe('profile');
    expect(selectAccountView({ ...SIGNED_OUT, isGuest: true, panel: 'sign-up' })).toBe('sign-up');
    expect(selectAccountView({ ...SIGNED_OUT, panel: 'forgot' })).toBe('forgot');
  });
});

describe('readTextField', () => {
  it('reads a text field and answers empty for a missing or a file field', () => {
    const form = new FormData();
    form.set('email', 'ada@example.org');
    form.set('photo', new Blob(['x']));
    expect(readTextField(form, 'email')).toBe('ada@example.org');
    expect(readTextField(form, 'photo')).toBe('');
    expect(readTextField(form, 'missing')).toBe('');
  });
});

describe('selectProfileChoices', () => {
  const KEPT = { signInMethods: ['password'], email: 'ada@example.org', isEmailVerified: false };

  it('offers a passkey only when the browser can make one and the player has none', () => {
    expect(selectProfileChoices(KEPT, true).canAddPasskey).toBe(true);
    expect(selectProfileChoices(KEPT, false).canAddPasskey).toBe(false);
    expect(selectProfileChoices({ ...KEPT, signInMethods: ['passkey'] }, true).canAddPasskey).toBe(
      false,
    );
  });

  it('asks to confirm an address that is known and not yet confirmed', () => {
    expect(selectProfileChoices(KEPT, true).needsEmailConfirmation).toBe(true);
    expect(
      selectProfileChoices({ ...KEPT, isEmailVerified: true }, true).needsEmailConfirmation,
    ).toBe(false);
    expect(selectProfileChoices({ ...KEPT, email: null }, true).needsEmailConfirmation).toBe(false);
  });
});

describe('isEmailRefused', () => {
  it('reads a refused e-mail only, and no answer yet as not refused', () => {
    expect(isEmailRefused('refused')).toBe(true);
    expect(isEmailRefused('sent')).toBe(false);
    expect(isEmailRefused(undefined)).toBe(false);
  });
});
