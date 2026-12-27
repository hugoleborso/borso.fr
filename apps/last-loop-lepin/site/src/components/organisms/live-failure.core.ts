import type { SelfPunchFailureKey } from './self-punch.core';

export type LiveAction = 'follow' | 'feed-alert' | 'sheet-alert' | 'punch';

export type LiveFailureKey = 'follow.failed' | 'push.failed' | SelfPunchFailureKey;

export interface LiveFailures {
  readonly hasFollowFailed: boolean;
  readonly hasSheetAlertFailed: boolean;
  readonly punchFailureKey: SelfPunchFailureKey | null;
  readonly isDialogOpen: boolean;
}

// @FollowsBlueprint core-view-projection
export function selectLiveFailureKey(
  latestAction: LiveAction,
  { hasFollowFailed, hasSheetAlertFailed, punchFailureKey, isDialogOpen }: LiveFailures,
): LiveFailureKey | null {
  if (latestAction === 'follow' && hasFollowFailed) return 'follow.failed';
  if (latestAction === 'punch') return isDialogOpen ? null : punchFailureKey;
  if (latestAction !== 'sheet-alert' || isDialogOpen) return null;
  return hasSheetAlertFailed ? 'push.failed' : null;
}
