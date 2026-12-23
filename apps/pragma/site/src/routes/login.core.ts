/** @Feature auth */

import type { ParseKeys } from 'i18next';
import { z } from 'zod';
import { ApiError } from '../lib/api.client';

export const DEFAULT_POST_LOGIN_PATH = '/app';

const TOO_MANY_ATTEMPTS_STATUS = 429;
const WRONG_PASSWORD_STATUS = 401;
const NOT_BOOTSTRAPPED_STATUS = 503;

export const UNKNOWN_LOGIN_ERROR_KEY: ParseKeys = 'auth.unknownError';

const SIGN_IN_REFUSAL_KEY_BY_STATUS: ReadonlyMap<number, ParseKeys> = new Map([
  [TOO_MANY_ATTEMPTS_STATUS, 'auth.rateLimited'],
  [WRONG_PASSWORD_STATUS, 'auth.invalidPassword'],
  [NOT_BOOTSTRAPPED_STATUS, 'auth.notBootstrapped'],
]);

// @FollowsBlueprint core-label-key
export function selectSignInRefusalKey(error: unknown): ParseKeys | null {
  return error instanceof ApiError
    ? (SIGN_IN_REFUSAL_KEY_BY_STATUS.get(error.status) ?? null)
    : null;
}

const RECOVERY_REFUSAL_KEY_BY_STATUS: ReadonlyMap<number, ParseKeys> = new Map([
  [TOO_MANY_ATTEMPTS_STATUS, 'auth.recoveryRateLimited'],
  [WRONG_PASSWORD_STATUS, 'auth.invalidRecovery'],
  [NOT_BOOTSTRAPPED_STATUS, 'auth.notBootstrapped'],
]);

export function selectRecoveryRefusalKey(error: unknown): ParseKeys | null {
  return error instanceof ApiError
    ? (RECOVERY_REFUSAL_KEY_BY_STATUS.get(error.status) ?? null)
    : null;
}

export const SAID_WHEN_SIGN_IN_REFUSED = {
  isSaidByScreen: (error: unknown): boolean => selectSignInRefusalKey(error) !== null,
} as const;

export const SAID_WHEN_RECOVERY_REFUSED = {
  isSaidByScreen: (error: unknown): boolean => selectRecoveryRefusalKey(error) !== null,
} as const;

const locationStateSchema = z.object({ from: z.string().min(1) }).partial();

export function selectPostLoginPath(locationState: unknown): string {
  const checkedState = locationStateSchema.safeParse(locationState);
  if (!checkedState.success) return DEFAULT_POST_LOGIN_PATH;
  return checkedState.data.from ?? DEFAULT_POST_LOGIN_PATH;
}
