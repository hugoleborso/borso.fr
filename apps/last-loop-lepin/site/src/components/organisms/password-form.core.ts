import { MINIMUM_PASSWORD_LENGTH } from '@domain/account-limits.core';
import { isPasswordChangeRequired } from './sign-in-errors.core';

export type PasswordFormMode = 'sign-in' | 'sign-up';

export type PasswordFormStep = PasswordFormMode | 'new-password';

export const PASSWORD_FORM_MODES = [
  'sign-in',
  'sign-up',
] as const satisfies readonly PasswordFormMode[];

interface PasswordFormStepView {
  readonly submitKey:
    | 'account.password.submit-sign-in'
    | 'account.password.submit-sign-up'
    | 'account.password.submit-new-password';
  readonly passwordAutoComplete: 'current-password' | 'new-password';
  readonly passwordMinimumLength: number;
  readonly asksDisplayName: boolean;
  readonly asksNewPassword: boolean;
  readonly offersForgottenPassword: boolean;
}

const ANY_LENGTH = 1;

const VIEW_BY_STEP: Readonly<Record<PasswordFormStep, PasswordFormStepView>> = {
  'sign-in': {
    submitKey: 'account.password.submit-sign-in',
    passwordAutoComplete: 'current-password',
    passwordMinimumLength: ANY_LENGTH,
    asksDisplayName: false,
    asksNewPassword: false,
    offersForgottenPassword: true,
  },
  'sign-up': {
    submitKey: 'account.password.submit-sign-up',
    passwordAutoComplete: 'new-password',
    passwordMinimumLength: MINIMUM_PASSWORD_LENGTH,
    asksDisplayName: true,
    asksNewPassword: false,
    offersForgottenPassword: false,
  },
  'new-password': {
    submitKey: 'account.password.submit-new-password',
    passwordAutoComplete: 'current-password',
    passwordMinimumLength: ANY_LENGTH,
    asksDisplayName: false,
    asksNewPassword: true,
    offersForgottenPassword: false,
  },
};

// @FollowsBlueprint core-view-intent
export function selectPasswordFormStep(
  mode: PasswordFormMode,
  hasServerAskedNewPassword: boolean,
): PasswordFormStep {
  if (mode === 'sign-in' && hasServerAskedNewPassword) return 'new-password';
  return mode;
}

export function describePasswordFormStep(step: PasswordFormStep): PasswordFormStepView {
  return VIEW_BY_STEP[step];
}

export interface PasswordFormValues {
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
  readonly newPassword: string;
}

export interface PasswordSignInPayload {
  readonly email: string;
  readonly password: string;
  readonly newPassword?: string;
}

export function isNewPasswordAsked(
  lastSignInError: unknown,
  lastSentSignIn: PasswordSignInPayload | undefined,
): boolean {
  return isPasswordChangeRequired(lastSignInError) || lastSentSignIn?.newPassword !== undefined;
}

export function buildPasswordSignInPayload(
  values: PasswordFormValues,
  step: PasswordFormStep,
): PasswordSignInPayload {
  const credentials = { email: values.email.trim(), password: values.password };
  if (step !== 'new-password') return credentials;
  return { ...credentials, newPassword: values.newPassword };
}

export function buildPasswordSignUpPayload(values: PasswordFormValues) {
  return {
    email: values.email.trim(),
    password: values.password,
    displayName: values.displayName.trim(),
  };
}

interface PasswordSend {
  readonly error: Error | null;
  readonly isPending: boolean;
}

export interface PasswordFormFacts {
  readonly mode: PasswordFormMode;
  readonly signIn: PasswordSend & { readonly variables: PasswordSignInPayload | undefined };
  readonly signUp: PasswordSend;
  readonly isLatestAction: boolean;
}

export interface PasswordFormView extends PasswordFormStepView {
  readonly step: PasswordFormStep;
  readonly failure: Error | null;
  readonly isSending: boolean;
}

// @FollowsBlueprint core-view-projection
export function describePasswordForm(facts: PasswordFormFacts): PasswordFormView {
  const { mode, signIn, signUp } = facts;
  const step = selectPasswordFormStep(mode, isNewPasswordAsked(signIn.error, signIn.variables));
  const failure = { 'sign-in': signIn.error, 'sign-up': signUp.error }[mode];
  return {
    ...describePasswordFormStep(step),
    step,
    failure: facts.isLatestAction ? failure : null,
    isSending: signIn.isPending || signUp.isPending,
  };
}
