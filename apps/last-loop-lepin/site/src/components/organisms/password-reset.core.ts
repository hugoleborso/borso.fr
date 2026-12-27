import { isNotFoundError } from '../../lib/api-error.utils';

export type PasswordResetErrorKey =
  | 'admin.password-reset.not-found'
  | 'admin.password-reset.failed';

// @FollowsBlueprint core-error-to-key
export function selectPasswordResetErrorKey(error: unknown): PasswordResetErrorKey {
  if (isNotFoundError(error)) return 'admin.password-reset.not-found';
  return 'admin.password-reset.failed';
}
