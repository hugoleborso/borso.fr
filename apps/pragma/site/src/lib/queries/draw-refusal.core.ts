/** @Feature concert-registrations */

import { ApiError } from '../api.client';

const ALREADY_DRAWN_STATUS = 409;

export function isAlreadyDrawn(error: unknown): boolean {
  return error instanceof ApiError && error.status === ALREADY_DRAWN_STATUS;
}

export type DrawErrorKey = 'sessions.drawAlreadyMade' | 'sessions.drawFailed';

// @FollowsBlueprint core-label-key
export function selectDrawErrorKey(error: unknown): DrawErrorKey | null {
  if (error === null) return null;
  return isAlreadyDrawn(error) ? 'sessions.drawAlreadyMade' : 'sessions.drawFailed';
}
