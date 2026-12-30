import { describe, expect, it } from 'vitest';
import {
  type AccountViewInput,
  readResetToken,
  readTextField,
  selectAccountView,
  selectProfileChoices,
  describeQuickSignIn,
  isGoogleFailureShown,
} from './account-view.core';

const SIGNED_OUT: AccountViewInput = {
  resetToken: null,
  player: { data: null, isLoadingError: false },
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

function viewWhen(isLoadingError: boolean) {
  return selectAccountView({ ...SIGNED_OUT, player: { data: undefined, isLoadingError } });
}

function readAs(isGuest: boolean) {
  return { data: { isGuest }, isLoadingError: false };
}

describe('selectAccountView', () => {
  it('opens the link a player followed before anything else', () => {
    expect(
      selectAccountView({
        ...SIGNED_OUT,
        player: { data: undefined, isLoadingError: false },
        resetToken: 't',
      }),
    ).toBe('new-password');
  });

  it('waits, then says when the account could not be read', () => {
    expect(viewWhen(false)).toBe('loading');
    expect(viewWhen(true)).toBe('unreachable');
  });

  it('shows the profile to a kept account and the chosen panel to a guest or a stranger', () => {
    expect(selectAccountView({ ...SIGNED_OUT, player: readAs(false) })).toBe('profile');
    expect(selectAccountView({ ...SIGNED_OUT, player: readAs(true), panel: 'sign-up' })).toBe(
      'sign-up',
    );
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

describe('describeQuickSignIn', () => {
  const IDLE = { isIdle: true, error: null };
  const GOOGLE_FAILURE = new Error('google');
  const PASSKEY_FAILURE = new Error('passkey');
  const refusedBy = (error: Error) => ({ isIdle: false, error });

  it('tells that Google did not load until a quick way was tried', () => {
    const untouched = { isLatestTried: true, google: IDLE, passkey: IDLE };
    const tried = { isIdle: false, error: null };
    expect(describeQuickSignIn(untouched)).toStrictEqual({
      failure: null,
      isLoadFailureTold: true,
    });
    expect(describeQuickSignIn({ ...untouched, google: tried }).isLoadFailureTold).toBe(false);
    expect(describeQuickSignIn({ ...untouched, passkey: tried }).isLoadFailureTold).toBe(false);
  });

  it('shows the failure of Google, or that of the passkey', () => {
    const facts = { isLatestTried: true, google: IDLE, passkey: refusedBy(PASSKEY_FAILURE) };
    expect(describeQuickSignIn(facts).failure).toBe(PASSKEY_FAILURE);
    expect(describeQuickSignIn({ ...facts, google: refusedBy(GOOGLE_FAILURE) }).failure).toBe(
      GOOGLE_FAILURE,
    );
  });

  it('says nothing once another way was tried since', () => {
    const past = { isLatestTried: false, google: refusedBy(GOOGLE_FAILURE), passkey: IDLE };
    expect(describeQuickSignIn(past).failure).toBeNull();
    expect(describeQuickSignIn({ ...past, google: IDLE }).isLoadFailureTold).toBe(false);
  });
});

describe('isGoogleFailureShown', () => {
  it('shows a button that did not load only while the notice has its place', () => {
    expect(isGoogleFailureShown(true, true)).toBe(true);
    expect(isGoogleFailureShown(true, false)).toBe(false);
    expect(isGoogleFailureShown(false, true)).toBe(false);
  });
});
