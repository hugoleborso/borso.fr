export type LiveAction = 'follow' | 'feed-alert' | 'sheet-alert' | 'punch';

export type LiveFailureKey = 'follow.failed' | 'push.failed';

export interface LiveFailures {
  readonly hasFollowFailed: boolean;
  readonly hasSheetAlertFailed: boolean;
  readonly isSheetOpen: boolean;
}

// @FollowsBlueprint core-view-projection
export function selectLiveFailureKey(
  latestAction: LiveAction,
  { hasFollowFailed, hasSheetAlertFailed, isSheetOpen }: LiveFailures,
): LiveFailureKey | null {
  if (latestAction === 'follow' && hasFollowFailed) return 'follow.failed';
  if (latestAction !== 'sheet-alert' || isSheetOpen) return null;
  return hasSheetAlertFailed ? 'push.failed' : null;
}
