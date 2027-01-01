import { isNotFoundError } from '../../lib/api-error.utils';
import type { SendSubject } from './admin-errors.core';

export type PasswordResetErrorKey =
  | 'admin.password-reset.not-found'
  | 'admin.password-reset.failed';

// @FollowsBlueprint core-error-to-key
export function selectPasswordResetErrorKey(error: unknown): PasswordResetErrorKey {
  if (isNotFoundError(error)) return 'admin.password-reset.not-found';
  return 'admin.password-reset.failed';
}

export function selectPasswordFact(email: string): SendSubject['fact'] {
  return `password:${email.trim().toLowerCase()}`;
}
