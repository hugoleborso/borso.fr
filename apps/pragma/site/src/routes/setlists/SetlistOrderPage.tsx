/** @Feature setlists */

import { indexRows } from '../../lib/found-row.utils';
import { type JSX, useMemo, useState } from 'react';
import { sayWhenGone } from '../../lib/missing-record.utils';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { isReadUnanswered } from '../../lib/failure-notice.core';
import { BottomActions } from '../../components/atoms/BottomActions';
import { Button } from '../../components/atoms/Button';
import { ButtonLink } from '../../components/atoms/ButtonLink';
import { EmptyState } from '../../components/molecules/EmptyState';
import { NotFoundNotice } from '../../components/molecules/NotFoundNotice';
import { PageHeader } from '../../components/molecules/PageHeader';
import { SetlistOrderList } from '../../components/organisms/SetlistOrderList';
import { interleaveBreaks, toOrderRows } from '../../components/organisms/setlist-breaks.core';
import {
  useBreaksFollowingEntries,
  useSetlistBreaks,
} from '../../lib/queries/setlist-breaks.queries';
import {
  useReorderSetlist,
  useSetlistEntriesToReorder,
  useUpdateSetlistEntry,
} from '../../lib/queries/setlist-entries.queries';
import { useSetlist } from '../../lib/queries/setlists.queries';
import { useSongsList } from '../../lib/queries/songs.queries';
import { selectSetlistDisplayName } from '../../lib/setlist-name.utils';
import { useIsOnline } from '../../components/molecules/online-status.hook';
import { useOutbox } from '../../components/molecules/outbox.hook';
import { useStepBackTo } from '../../components/molecules/step-back.hook';
import { formatSetlistOrder } from '../../components/organisms/setlist-editor.utils';
import { useCopyText } from '../../lib/copy-text.hook';
import { isOrderReadyToEdit, ORDER_BACK_PARAM, selectOrderExitPath } from './setlist-order.core';
import { ReadStatus } from '../../components/molecules/ReadStatus';

const NO_ROWS: readonly never[] = [];

// @FollowsBlueprint route-detail-page
export function SetlistOrderPage(): JSX.Element {
  const { setlistId } = useParams<{ setlistId: string }>();
  const { t } = useTranslation();
  if (setlistId === undefined) {
    return <p className="px-4 py-4 text-danger sm:px-9 sm:py-7">{t('setlist.missingId')}</p>;
  }
  return <SetlistOrder setlistId={setlistId} />;
}

function SetlistOrder({ setlistId }: { setlistId: string }): JSX.Element {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const exitPath = selectOrderExitPath(setlistId, searchParams.get(ORDER_BACK_PARAM));
  const stepBackToExit = useStepBackTo(exitPath);
  const setlistQuery = useSetlist(setlistId);
  const entriesQuery = useSetlistEntriesToReorder(setlistId);
  const isOnline = useIsOnline();
  const { waitingRoots } = useOutbox();
  const breaksQuery = useSetlistBreaks(setlistId);
  const breaksFollowing = useBreaksFollowingEntries();
  const songsQuery = useSongsList();
  const reorder = useReorderSetlist();
  const updateEntry = useUpdateSetlistEntry();
  const [isOrderShown, setIsOrderShown] = useState(false);
  const [pinnedArea, setPinnedArea] = useState<HTMLElement | null>(null);
  const setlistEntries = entriesQuery.data?.entries ?? NO_ROWS;
  const songsById = useMemo(() => indexRows(songsQuery.data?.songs), [songsQuery.data]);
  const copyText = useCopyText();
  const copyOrder = {
    feedback: copyText.feedback,
    copy: () => copyText.copy(formatSetlistOrder(setlistEntries, songsById)),
  };
  const setlist = setlistQuery.data?.setlist ?? null;

  const isOrderUnread = isReadUnanswered(entriesQuery);
  const canReorder =
    isOrderShown ||
    isOrderReadyToEdit({
      isFetchedAfterMount: entriesQuery.isFetchedAfterMount && !isOrderUnread,
      hasKnownOrder: entriesQuery.data !== undefined,
      isOnline,
      waitingRoots,
    });
  if (canReorder && !isOrderShown) setIsOrderShown(true);
  if (!canReorder && isOrderUnread) {
    return <NotFoundNotice message={null} backTo={exitPath} backLabel={t('setlist.title')} />;
  }
  if (!canReorder || selectReadOutcome([setlistQuery]) === 'loading') {
    return (
      <p className="px-4 py-4 text-meta text-ink-soft italic sm:px-9 sm:py-7">
        {t('common.loading')}
      </p>
    );
  }
  if (setlist === null) {
    return (
      <NotFoundNotice
        message={sayWhenGone(setlistQuery.error, t('setlist.notFound'))}
        error={setlistQuery.error}
        backTo="/setlists"
        backLabel={t('setlist.title')}
      />
    );
  }

  const displayedName = selectSetlistDisplayName(setlist.name, t('setlist.untitled'));
  const rows = toOrderRows(
    // eslint-disable-next-line borso/no-default-on-unread-data -- a break is only drawn, no sentence says there is none
    interleaveBreaks(setlistEntries, breaksQuery.data?.breaks ?? NO_ROWS),
    songsById,
    t('setlist.break.orderTitle'),
  );

  return (
    <section
      data-fits-screen
      className="flex min-h-0 max-w-[960px] flex-1 flex-col px-4 pt-1 sm:px-9 sm:py-7"
    >
      <PageHeader
        back={{ to: exitPath, label: displayedName }}
        title={t('setlist.orderTitle')}
        className="mb-2 sm:mb-4 lg:mb-4"
      >
        <div ref={setPinnedArea} />
      </PageHeader>
      {copyOrder.feedback === null ? null : (
        <p
          role={copyOrder.feedback === 'copied' ? 'status' : 'alert'}
          className="m-0 mb-2 text-meta text-ink-soft"
        >
          {copyOrder.feedback === 'copied'
            ? t('setlist.orderCopied')
            : t('setlist.failure.copyOrder')}
        </p>
      )}
      {rows.length === 0 ? (
        <EmptyState icon="setlist">{t('setlist.orderEmpty')}</EmptyState>
      ) : (
        <ReadStatus outcome={selectReadOutcome([songsQuery])}>
          <SetlistOrderList
            rows={rows}
            pinnedArea={pinnedArea}
            onReorder={(orderedIds) => {
              const undoBreaks = breaksFollowing.followReorder(setlistId, orderedIds);
              reorder.mutate({ setlistId, entryIds: [...orderedIds] }, { onError: undoBreaks });
            }}
            onEnergyChange={(entryId, level) =>
              updateEntry.mutate({ setlistId, entryId, energy: level })
            }
          />
        </ReadStatus>
      )}
      <BottomActions>
        <Button variant="secondary" icon="copy" size="lg" onClick={copyOrder.copy}>
          {t('setlist.copyOrderOnItsPage')}
        </Button>
        <ButtonLink
          to={exitPath}
          replace
          onClick={stepBackToExit}
          variant="primary"
          icon="check"
          size="lg"
        >
          {t('setlist.orderDone')}
        </ButtonLink>
      </BottomActions>
    </section>
  );
}
