import { ApiError } from './api.client';

export type MissingRecordReason = 'not-found' | 'load-failed';

const NOT_FOUND_STATUS = 404;

export function isRecordGone(
  listed: readonly { readonly id: string }[],
  recordId: string,
): boolean {
  if (recordId === '' || listed.length === 0) return false;
  return !listed.some(({ id }) => id === recordId);
}

export function selectMissingRecordReason(error: unknown): MissingRecordReason {
  if (error instanceof ApiError && error.status === NOT_FOUND_STATUS) return 'not-found';
  return 'load-failed';
}
