/** @DependsOnExternal browser-local-storage */

import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';

const LAST_SYNC_KEY_PREFIX = 'pragma.last-sync.';

function lastSyncKeyOf(memberId: string): string {
  return `${LAST_SYNC_KEY_PREFIX}${memberId}`;
}

// @FollowsBlueprint adapter-storage-keyed-by-record
export function readLastSync(memberId: string): Date | null {
  const noted = deviceStorage.getItem(lastSyncKeyOf(memberId));
  if (noted === null) return null;
  const moment = new Date(noted);
  return Number.isNaN(moment.getTime()) ? null : moment;
}

export function noteLastSync(memberId: string, moment: Date): void {
  deviceStorage.setItem(lastSyncKeyOf(memberId), moment.toISOString());
}

export function forgetLastSync(memberId: string): void {
  deviceStorage.removeItem(lastSyncKeyOf(memberId));
}
