import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-error';
import {
  describePasswordForm,
  type PasswordFormFacts,
  buildPasswordSignInPayload,
  buildPasswordSignUpPayload,
  describePasswordFormStep,
  isNewPasswordAsked,
  PASSWORD_FORM_MODES,
  selectPasswordFormStep,
} from './password-form.core';

const VALUES = {
  email: ' lou@example.fr ',
  password: 'loop after loop',
  displayName: ' Lou Coureur ',
  newPassword: 'my own choice',
};

// @FollowsBlueprint test-pure-unit
describe('selectPasswordFormStep', () => {
  it('offers sign-in, then sign-up, in that order', () => {
    expect(PASSWORD_FORM_MODES).toEqual(['sign-in', 'sign-up']);
  });

  it('follows the chosen mode while no new password is asked for', () => {
    expect(selectPasswordFormStep('sign-in', false)).toBe('sign-in');
    expect(selectPasswordFormStep('sign-up', false)).toBe('sign-up');
  });

  it('asks for a new password once the server answered that a temporary one was used', () => {
    expect(selectPasswordFormStep('sign-in', true)).toBe('new-password');
  });

  it('keeps sign-up on sign-up, since a sign-up never meets a temporary password', () => {
    expect(selectPasswordFormStep('sign-up', true)).toBe('sign-up');
  });
});

describe('isNewPasswordAsked', () => {
  const changeRequired = new ApiError(409, { reason: 'password-change-required' });
  const credentials = { email: 'lou@example.fr', password: 'temporary-123' };

  it('asks once the server answered that a temporary password was used', () => {
    expect(isNewPasswordAsked(changeRequired, credentials)).toBe(true);
  });

  it('keeps asking while a new password is on its way and after it is refused', () => {
    const resubmitted = { ...credentials, newPassword: 'my own choice' };
    expect(isNewPasswordAsked(null, resubmitted)).toBe(true);
    expect(
      isNewPasswordAsked(new ApiError(401, { reason: 'invalid-credentials' }), resubmitted),
    ).toBe(true);
  });

  it('asks nothing before any answer, nor after a plain refusal', () => {
    expect(isNewPasswordAsked(null, undefined)).toBe(false);
    expect(
      isNewPasswordAsked(new ApiError(401, { reason: 'invalid-credentials' }), credentials),
    ).toBe(false);
  });
});

describe('describePasswordFormStep', () => {
  it('asks only the email and the current password to sign in', () => {
    expect(describePasswordFormStep('sign-in')).toEqual({
      submitKey: 'account.password.submit-sign-in',
      passwordAutoComplete: 'current-password',
      passwordMinimumLength: 1,
      asksDisplayName: false,
      asksNewPassword: false,
      offersForgottenPassword: true,
    });
  });

  it('asks a name and a new password to create an account', () => {
    expect(describePasswordFormStep('sign-up')).toEqual({
      submitKey: 'account.password.submit-sign-up',
      passwordAutoComplete: 'new-password',
      passwordMinimumLength: 8,
      asksDisplayName: true,
      asksNewPassword: false,
      offersForgottenPassword: false,
    });
  });

  it('asks the temporary password and a new one after a reset', () => {
    expect(describePasswordFormStep('new-password')).toEqual({
      submitKey: 'account.password.submit-new-password',
      passwordAutoComplete: 'current-password',
      passwordMinimumLength: 1,
      asksDisplayName: false,
      asksNewPassword: true,
      offersForgottenPassword: false,
    });
  });
});

describe('buildPasswordSignInPayload', () => {
  it('sends the trimmed email and the password as typed', () => {
    expect(buildPasswordSignInPayload(VALUES, 'sign-in')).toEqual({
      email: 'lou@example.fr',
      password: 'loop after loop',
    });
  });

  it('adds the new password only at the new-password step', () => {
    expect(buildPasswordSignInPayload(VALUES, 'new-password')).toEqual({
      email: 'lou@example.fr',
      password: 'loop after loop',
      newPassword: 'my own choice',
    });
  });
});

describe('buildPasswordSignUpPayload', () => {
  it('sends the trimmed email and name, and the password as typed', () => {
    expect(buildPasswordSignUpPayload(VALUES)).toEqual({
      email: 'lou@example.fr',
      password: 'loop after loop',
      displayName: 'Lou Coureur',
    });
  });
});

describe('describePasswordForm', () => {
  const FACTS: PasswordFormFacts = {
    mode: 'sign-in',
    signIn: { error: null, isPending: false, variables: undefined },
    signUp: { error: null, isPending: false },
    isLatestAction: true,
  };
  const refusedSignIn = new ApiError(401, { reason: 'invalid-credentials' });
  const refusedSignUp = new ApiError(409, { reason: 'email-uses-google' });
  const REFUSED: PasswordFormFacts = {
    ...FACTS,
    signIn: { ...FACTS.signIn, error: refusedSignIn },
    signUp: { ...FACTS.signUp, error: refusedSignUp },
  };

  it('draws the step of the chosen mode', () => {
    expect(describePasswordForm(FACTS)).toEqual({
      ...describePasswordFormStep('sign-in'),
      step: 'sign-in',
      failure: null,
      isSending: false,
    });
  });

  it('asks for a new password once a temporary one was used', () => {
    const signIn = {
      error: new ApiError(409, { reason: 'password-change-required' }),
      isPending: false,
      variables: { email: 'lou@example.fr', password: 'temporary-123' },
    };
    expect(describePasswordForm({ ...FACTS, signIn }).step).toBe('new-password');
  });

  it('shows the refusal of the open mode, only while it is the last thing the person did', () => {
    expect(describePasswordForm(REFUSED).failure).toBe(refusedSignIn);
    expect(describePasswordForm({ ...REFUSED, mode: 'sign-up' }).failure).toBe(refusedSignUp);
    expect(describePasswordForm({ ...REFUSED, isLatestAction: false }).failure).toBeNull();
  });

  it('holds the button while either send is leaving', () => {
    const signIn = { ...FACTS.signIn, isPending: true };
    const signUp = { ...FACTS.signUp, isPending: true };
    expect(describePasswordForm({ ...FACTS, signIn }).isSending).toBe(true);
    expect(describePasswordForm({ ...FACTS, signUp }).isSending).toBe(true);
  });
});
