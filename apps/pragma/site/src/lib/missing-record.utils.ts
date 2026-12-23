import { ApiError } from './api.client';

const NOT_FOUND_STATUS = 404;

// @FollowsBlueprint utils-pure-module
export function isRecordGone(error: unknown): boolean {
  return error instanceof ApiError && error.status === NOT_FOUND_STATUS;
}

export const SAID_WHEN_GONE = { isSaidByScreen: isRecordGone } as const;

export function sayWhenGone(error: unknown, message: string): string | null {
  return isRecordGone(error) ? message : null;
}
