import { ApiError } from '../../lib/api-error';

const NOT_FOUND_STATUS = 404;

export type PasswordResetErrorKey =
  | 'admin.password-reset.not-found'
  | 'admin.password-reset.failed';

// @FollowsBlueprint core-error-to-key
export function selectPasswordResetErrorKey(error: unknown): PasswordResetErrorKey {
  if (error instanceof ApiError && error.status === NOT_FOUND_STATUS) {
    return 'admin.password-reset.not-found';
  }
  return 'admin.password-reset.failed';
}
