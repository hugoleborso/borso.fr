/**
 * @Feature practice-mode
 * @DependsOnExternal browser-local-storage
 */

import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';

const PRACTICE_KEY_PREFIX = 'pragma.practice.';

function practiceKeyOfSession(sessionId: string): string {
  return `${PRACTICE_KEY_PREFIX}${sessionId}`;
}

// @FollowsBlueprint adapter-storage-keyed-by-record
export function readStoredPracticePosition(sessionId: string): string | null {
  return deviceStorage.getItem(practiceKeyOfSession(sessionId));
}

export function writePracticePosition(sessionId: string, position: string): void {
  deviceStorage.setItem(practiceKeyOfSession(sessionId), position);
}

export function forgetPracticePosition(sessionId: string): void {
  deviceStorage.removeItem(practiceKeyOfSession(sessionId));
}
