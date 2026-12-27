import { ApiError } from './api-error';

const NOT_FOUND_STATUS = 404;

// @FollowsBlueprint utils-pure-module
export function isNotFoundError(error: unknown): boolean {
  return error instanceof ApiError && error.status === NOT_FOUND_STATUS;
}
