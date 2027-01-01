import {
  PASSWORD_RESET_WINDOW_MINUTES,
  PASSWORD_SIGN_IN_WINDOW_MINUTES,
} from '@domain/account-limits.core';
import { z } from 'zod';
import { ApiError } from '../../lib/api-error';

const DENIAL_REASONS = [
  'invalid-token',
  'email-unverified',
  'misconfigured',
  'invalid-credentials',
  'too-many-attempts',
  'email-uses-google',
  'email-uses-password',
  'password-change-required',
  'reset-link-expired',
] as const;

type DenialReason = (typeof DENIAL_REASONS)[number];

export const SIGN_IN_ERROR_VALUES = { minutes: PASSWORD_SIGN_IN_WINDOW_MINUTES } as const;

export const PASSWORD_RESET_ERROR_VALUES = { minutes: PASSWORD_RESET_WINDOW_MINUTES } as const;

export type SignInErrorKey = `account.error.${DenialReason}` | 'account.error.sign-in-failed';

const deniedBodySchema = z.object({ reason: z.enum(DENIAL_REASONS) });

function readDenialReason(error: unknown): DenialReason | null {
  if (!(error instanceof ApiError)) return null;
  const denied = deniedBodySchema.safeParse(error.body);
  return denied.success ? denied.data.reason : null;
}

// @FollowsBlueprint core-error-to-key
export function selectSignInErrorKey(error: unknown): SignInErrorKey {
  const reason = readDenialReason(error);
  return reason === null ? 'account.error.sign-in-failed' : `account.error.${reason}`;
}

export type ForgottenPasswordErrorKey =
  | `account.error.${DenialReason}`
  | 'account.forgotten-password.failed';

export function selectForgottenPasswordErrorKey(error: unknown): ForgottenPasswordErrorKey {
  const reason = readDenialReason(error);
  return reason === null ? 'account.forgotten-password.failed' : `account.error.${reason}`;
}

export function isResetLinkExpired(error: unknown): boolean {
  return readDenialReason(error) === 'reset-link-expired';
}

export function isPasswordChangeRequired(error: unknown): boolean {
  return readDenialReason(error) === 'password-change-required';
}

export type NewPasswordStep = 'form' | 'saved' | 'expired';

// @FollowsBlueprint core-view-intent
export function selectNewPasswordStep(isSaved: boolean, error: unknown): NewPasswordStep {
  if (isSaved) return 'saved';
  return isResetLinkExpired(error) ? 'expired' : 'form';
}
