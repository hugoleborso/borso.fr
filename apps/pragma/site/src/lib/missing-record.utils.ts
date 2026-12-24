import { ApiError } from './api.client';

const NOT_FOUND_STATUS = 404;

// @FollowsBlueprint utils-pure-module
export function isRecordGone(error: unknown): boolean {
  return error instanceof ApiError && error.status === NOT_FOUND_STATUS;
}

export function sayWhenGone(error: unknown, message: string): string | null {
  return isRecordGone(error) ? message : null;
}

export function isListedRecordGone(
  listed: readonly { readonly id: string }[],
  recordId: string,
): boolean {
  if (recordId === '' || listed.length === 0) return false;
  return !listed.some(({ id }) => id === recordId);
}
