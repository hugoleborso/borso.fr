import type { useApplyPushBell } from '../../lib/queries/push.queries';
import type { AdminErrorMessage } from './admin-errors.core';
import { type LiveAction, selectLiveFailure } from './live-failure.core';
import { RefusalText } from './RefusalText';

interface LiveFailureProps {
  readonly latestAction: LiveAction;
  readonly followRefusal: AdminErrorMessage | null;
  readonly punchRefusal: AdminErrorMessage | null;
  readonly sheetBell: Pick<ReturnType<typeof useApplyPushBell>, 'isError'>;
  readonly isDialogOpen: boolean;
}

// @FollowsBlueprint organism-presentational
export function LiveFailure({ latestAction, sheetBell, ...failures }: LiveFailureProps) {
  return (
    <RefusalText
      failure={selectLiveFailure(latestAction, {
        ...failures,
        hasSheetAlertFailed: sheetBell.isError,
      })}
    />
  );
}
