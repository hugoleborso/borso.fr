import { useTranslation } from 'react-i18next';
import { listPresent } from '../../lib/optional.utils';
import type { useApplyPushBell } from '../../lib/queries/push.queries';
import type { useSelfPunch } from '../../lib/queries/punches';
import { ErrorText } from '../atoms/ErrorText';
import { FollowFailure } from './FollowFailure';
import { type LiveAction, selectLiveFailureKey } from './live-failure.core';
import { selectPunchFailureKey } from './self-punch.core';

interface LiveFailureProps {
  readonly latestAction: LiveAction;
  readonly namesNotFollowed: readonly string[];
  readonly sheetBell: Pick<ReturnType<typeof useApplyPushBell>, 'isError'>;
  readonly punch: Pick<ReturnType<typeof useSelfPunch>, 'error'>;
  readonly isDialogOpen: boolean;
}

// @FollowsBlueprint organism-presentational
export function LiveFailure({
  latestAction,
  namesNotFollowed,
  sheetBell,
  punch,
  isDialogOpen,
}: LiveFailureProps) {
  const { t } = useTranslation();
  const failureKey = selectLiveFailureKey(latestAction, {
    hasFollowFailed: namesNotFollowed.length > 0,
    hasSheetAlertFailed: sheetBell.isError,
    punchFailureKey: listPresent(punch.error).map(selectPunchFailureKey)[0] ?? null,
    isDialogOpen,
  });
  const isFollowNotSaved = failureKey === 'follow.failed';
  return listPresent(failureKey).map((key) =>
    isFollowNotSaved ? (
      <FollowFailure key={key} names={namesNotFollowed} />
    ) : (
      <ErrorText key={key}>{t(key)}</ErrorText>
    ),
  );
}
