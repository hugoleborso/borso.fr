import { type AdminErrorMessage, ALERTS_FAILURE } from './admin-errors.core';

export type LiveAction = 'follow' | 'feed-alert' | 'sheet-alert' | 'punch';

export interface LiveFailures {
  readonly followRefusal: AdminErrorMessage | null;
  readonly punchRefusal: AdminErrorMessage | null;
  readonly hasSheetAlertFailed: boolean;
  readonly isDialogOpen: boolean;
}

// @FollowsBlueprint core-view-projection
export function selectLiveFailure(
  latestAction: LiveAction,
  { followRefusal, punchRefusal, hasSheetAlertFailed, isDialogOpen }: LiveFailures,
): AdminErrorMessage | null {
  if (latestAction === 'follow') return followRefusal;
  if (latestAction === 'punch') return isDialogOpen ? null : punchRefusal;
  if (latestAction !== 'sheet-alert' || isDialogOpen) return null;
  return hasSheetAlertFailed ? ALERTS_FAILURE : null;
}
