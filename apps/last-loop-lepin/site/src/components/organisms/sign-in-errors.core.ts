import { PASSWORD_SIGN_IN_WINDOW_MINUTES } from '@domain/account-limits.core';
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
] as const;

type DenialReason = (typeof DENIAL_REASONS)[number];

export const SIGN_IN_ERROR_VALUES = { minutes: PASSWORD_SIGN_IN_WINDOW_MINUTES } as const;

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

export function isPasswordChangeRequired(error: unknown): boolean {
  return readDenialReason(error) === 'password-change-required';
}
