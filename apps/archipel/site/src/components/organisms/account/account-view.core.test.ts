import { describe, expect, it } from 'vitest';
import {
  type AccountViewInput,
  readResetToken,
  readTextField,
  selectAccountView,
  selectProfileChoices,
} from './account-view.core';

const SIGNED_OUT: AccountViewInput = {
  resetToken: null,
  readStatus: 'success',
  isGuest: null,
  panel: 'sign-in',
};

// @FollowsBlueprint test-pure-unit
describe('readResetToken', () => {
  it('reads the reset token from the address', () => {
    expect(readResetToken('?reset=xyz&other=1')).toBe('xyz');
  });

  it('ignores an address with no reset token, an empty one, or an old confirmation link', () => {
    expect(readResetToken('')).toBeNull();
    expect(readResetToken('?reset=')).toBeNull();
    expect(readResetToken('?verify=abc')).toBeNull();
  });
});

describe('selectAccountView', () => {
  it('opens the link a player followed before anything else', () => {
    expect(
      selectAccountView({
        ...SIGNED_OUT,
        readStatus: 'pending',
        resetToken: 't',
      }),
    ).toBe('new-password');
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
  const KEPT = { signInMethods: ['password'] };

  it('offers a passkey only when the browser can make one and the player has none', () => {
    expect(selectProfileChoices(KEPT, true).canAddPasskey).toBe(true);
    expect(selectProfileChoices(KEPT, false).canAddPasskey).toBe(false);
    expect(selectProfileChoices({ ...KEPT, signInMethods: ['passkey'] }, true).canAddPasskey).toBe(
      false,
    );
  });
});
