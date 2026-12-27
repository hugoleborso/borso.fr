import { ApiError } from './api-error';

const NOT_FOUND_STATUS = 404;
const CONFLICT_STATUS = 409;

// @FollowsBlueprint utils-pure-module
export function isNotFoundError(error: unknown): boolean {
  return error instanceof ApiError && error.status === NOT_FOUND_STATUS;
}

export function isOutdatedViewError(error: unknown): boolean {
  if (isNotFoundError(error)) return true;
  return error instanceof ApiError && error.status === CONFLICT_STATUS;
}
