import { useTranslation } from 'react-i18next';
import { listPresent } from '../../lib/optional.utils';
import type { useToggleFollow } from '../../lib/queries/follows.queries';
import type { useApplyPushBell } from '../../lib/queries/push.queries';
import { ErrorText } from '../atoms/ErrorText';
import { type LiveAction, selectLiveFailureKey } from './live-failure.core';

interface LiveFailureProps {
  readonly latestAction: LiveAction;
  readonly follow: Pick<ReturnType<typeof useToggleFollow>, 'isError'>;
  readonly sheetBell: Pick<ReturnType<typeof useApplyPushBell>, 'isError'>;
  readonly isSheetOpen: boolean;
}

// @FollowsBlueprint organism-presentational
export function LiveFailure({ latestAction, follow, sheetBell, isSheetOpen }: LiveFailureProps) {
  const { t } = useTranslation();
  const failureKey = selectLiveFailureKey(latestAction, {
    hasFollowFailed: follow.isError,
    hasSheetAlertFailed: sheetBell.isError,
    isSheetOpen,
  });
  return listPresent(failureKey).map((key) => <ErrorText key={key}>{t(key)}</ErrorText>);
}
