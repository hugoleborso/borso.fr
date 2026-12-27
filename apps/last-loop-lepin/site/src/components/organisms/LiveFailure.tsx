import { useTranslation } from 'react-i18next';
import { listPresent } from '../../lib/optional.utils';
import type { useToggleFollow } from '../../lib/queries/follows.queries';
import type { useApplyPushBell } from '../../lib/queries/push.queries';
import type { useSelfPunch } from '../../lib/queries/punches';
import { ErrorText } from '../atoms/ErrorText';
import { type LiveAction, selectLiveFailureKey } from './live-failure.core';
import { selectPunchFailureKey } from './self-punch.core';

interface LiveFailureProps {
  readonly latestAction: LiveAction;
  readonly follow: Pick<ReturnType<typeof useToggleFollow>, 'isError'>;
  readonly sheetBell: Pick<ReturnType<typeof useApplyPushBell>, 'isError'>;
  readonly punch: Pick<ReturnType<typeof useSelfPunch>, 'error'>;
  readonly isDialogOpen: boolean;
}

// @FollowsBlueprint organism-presentational
export function LiveFailure({
  latestAction,
  follow,
  sheetBell,
  punch,
  isDialogOpen,
}: LiveFailureProps) {
  const { t } = useTranslation();
  const failureKey = selectLiveFailureKey(latestAction, {
    hasFollowFailed: follow.isError,
    hasSheetAlertFailed: sheetBell.isError,
    punchFailureKey: listPresent(punch.error).map(selectPunchFailureKey)[0] ?? null,
    isDialogOpen,
  });
  return listPresent(failureKey).map((key) => <ErrorText key={key}>{t(key)}</ErrorText>);
}
