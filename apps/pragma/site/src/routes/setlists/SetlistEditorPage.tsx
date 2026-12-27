/** @Feature setlists */

import { findKnown, indexRows } from '../../lib/found-row.utils';
import { isSetlistVoting, resolveSetlistStatus } from '@domain/setlist-vote.core';
import type { JSX } from 'react';
import { useMemo, useSyncExternalStore } from 'react';
import { sayWhenGone } from '../../lib/missing-record.utils';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { useReturnTo } from '../../components/molecules/step-back.hook';
import { getCurrentTime, readServerTime, subscribeClock } from '../../clock.store';
import { BrandLogo } from '../../components/atoms/BrandLogo';
import { NotFoundNotice } from '../../components/molecules/NotFoundNotice';
import { PageHeader } from '../../components/molecules/PageHeader';
import { SetlistEditor } from '../../components/organisms/SetlistEditor';
import { SetlistHeaderActions } from '../../components/organisms/SetlistHeaderActions';
import { SongsOffSpotifySheet } from '../../components/organisms/SongsOffSpotifySheet';
import { FoldOnPhone } from '../../components/atoms/FoldOnPhone';
import { useHeaderFold } from '../../components/molecules/header-fold.hook';
import { useFailureSaid } from '../../components/molecules/failure-said.hook';
import { useTimedOffer } from '../../components/molecules/timed-offer.hook';
import { SetlistViewTabs } from '../../components/molecules/SetlistViewTabs';
import { VoteInProgressBanner } from '../../components/molecules/VoteInProgressBanner';
import { formatSessionDate } from '../../lib/formatters.utils';
import { MEMBER_FILTER_PARAM } from '../../lib/next-concert.core';
import { useSignedInMember } from '../../lib/queries/me.queries';
import { useSetlistEntries } from '../../lib/queries/setlist-entries.queries';
import { useSetlist } from '../../lib/queries/setlists.queries';
import { useSongsList } from '../../lib/queries/songs.queries';
import { joinSummaryItems } from '../../components/molecules/summary-line.utils';
import { selectSetlistDisplayName } from '@domain/setlist-name.core';
import { useSetlistSessions } from '../../lib/setlist-sessions.hook';
import { formatSetlistOrder } from '../../components/organisms/setlist-editor.utils';
import { useCopyText } from '../../lib/copy-text.hook';
import { buildSetlistHeader, listTracksLeftOut } from './setlist-header.core';
import { type PlaylistOutcome, selectSetlistNotice } from './setlist-notice.core';
import { recordProductEvent } from '../../observability/product-event.adapter';
import {
  describeSetlistViewForEvent,
  buildSetlistViewParams,
  SETLIST_VIEW_PARAM,
  selectSetlistView,
  type SetlistView,
} from './setlist-view.core';

const LINEUP_LIST = '[data-lineup-grid]';
const NO_ROWS: readonly never[] = [];
const PLAYLIST_OUTCOME_MS = 5000;
const LINE_SEPARATOR = ' · ';
const TOTAL_DURATION_KEY = {
  minutes: 'home.totalMinutes',
  hoursMinutes: 'home.totalHoursMinutes',
} as const;
const SESSION_KIND_KEY = {
  concert: 'sessions.kindConcert',
  practice: 'sessions.kindPractice',
} as const;

// @FollowsBlueprint route-detail-page
export function SetlistEditorPage(): JSX.Element {
  const { setlistId } = useParams<{ setlistId: string }>();
  const { t } = useTranslation();
  if (setlistId === undefined) {
    return <p className="px-4 py-4 text-danger sm:px-9 sm:py-7">{t('setlist.missingId')}</p>;
  }
  return <SetlistDetail setlistId={setlistId} />;
}

function SetlistDetail({ setlistId }: { setlistId: string }): JSX.Element {
  const { t, i18n } = useTranslation();
  const returnTo = useReturnTo();
  const nowEpochMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  const setlistQuery = useSetlist(setlistId);
  const entriesQuery = useSetlistEntries(setlistId);
  const songsQuery = useSongsList();
  const signedInMember = useSignedInMember();
  const sessions = useSetlistSessions(setlistId) ?? NO_ROWS;
  const [searchParams, setSearchParams] = useSearchParams();
  const setlist = setlistQuery.data?.setlist ?? null;
  const setlistEntries = entriesQuery.data?.entries ?? NO_ROWS;

  const songsById = useMemo(() => indexRows(songsQuery.data?.songs), [songsQuery.data]);
  const header = buildSetlistHeader({
    sessions,
    durationsInSeconds: setlistEntries.map(
      (entry) => findKnown(songsById, entry.songId)?.durationSeconds,
    ),
    now: new Date(nowEpochMs),
  });
  const viewChoice = selectSetlistView({
    requestedView: searchParams.get(SETLIST_VIEW_PARAM),
    requestedMemberId: searchParams.get(MEMBER_FILTER_PARAM),
    signedInMemberId: signedInMember.data?.memberId ?? null,
  });
  const isLineupShown = viewChoice.view === 'lineup';
  const headerFold = useHeaderFold(LINEUP_LIST);
  const showView = (view: SetlistView, memberId: string | null): void => {
    headerFold.unfold();
    setSearchParams(buildSetlistViewParams(view, memberId), { replace: true });
  };

  const selectView = (view: SetlistView): void => {
    if (view === viewChoice.view) return;
    recordProductEvent('setlist_view_changed', { view: describeSetlistViewForEvent(view) });
    showView(view, viewChoice.memberId);
  };

  const copyText = useCopyText();
  const copyOrder = {
    feedback: copyText.feedback,
    copy: () => copyText.copy(formatSetlistOrder(setlistEntries, songsById)),
  };
  const playlistOutcome = useTimedOffer<PlaylistOutcome>(PLAYLIST_OUTCOME_MS);
  const notice = selectSetlistNotice(copyOrder.feedback, playlistOutcome.offered);
  const noticeLine = useFailureSaid(
    playlistOutcome.offered?.kind === 'refused' ? playlistOutcome.offered.error : null,
  );

  if (selectReadOutcome([setlistQuery]) === 'loading') {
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
  const spotifyPlaylist = setlist.spotifyPlaylist ?? null;
  const tracksLeftOut = listTracksLeftOut(
    viewChoice.view === 'songs' ? spotifyPlaylist : null,
    setlistEntries,
    songsQuery.data?.songs,
  );
  const isVoting = isSetlistVoting(setlist.status);
  const parent = header.parentSession;
  const backLabel =
    parent === null
      ? t('setlist.title')
      : [
          t(parent.kind === 'concert' ? SESSION_KIND_KEY.concert : SESSION_KIND_KEY.practice),
          formatSessionDate(parent.date, i18n.language),
        ].join(LINE_SEPARATOR);
  const summaryLine = joinSummaryItems([
    entriesQuery.data === undefined ? null : t('setlist.songCount', { count: header.songCount }),
    header.total === null
      ? null
      : t(TOTAL_DURATION_KEY[header.total.kind], {
          hours: header.total.hours,
          minutes: header.total.minutes,
        }),
  ]);

  return (
    <section
      ref={isLineupShown ? headerFold.followList : undefined}
      data-fits-screen={viewChoice.view === 'lineup' ? true : undefined}
      className="flex max-w-[960px] flex-col px-4 pt-1 pb-4 low-phone-with-strip:pt-0 low-phone-with-strip:pb-0 data-[fits-screen]:min-h-0 data-[fits-screen]:flex-1 data-[fits-screen]:pb-0 sm:px-9 sm:py-7"
    >
      <PageHeader
        back={{ to: header.backTo, label: backLabel }}
        title={displayedName}
        subtitle={
          <>
            <span className={notice === null ? undefined : 'max-sm:hidden'}>{summaryLine}</span>
            <SongsOffSpotifySheet tracks={tracksLeftOut} isHiddenOnPhone={notice !== null} />
          </>
        }
        className="mb-2 sm:mb-4"
        isFoldedOnPhone={isLineupShown ? headerFold.isFolded : undefined}
        actions={
          <SetlistHeaderActions
            setlistId={setlistId}
            name={setlist.name}
            displayedName={displayedName}
            status={resolveSetlistStatus(setlist.status)}
            isConcert={sessions.some((session) => session.kind === 'concert')}
            spotifyPlaylist={spotifyPlaylist}
            onCopyOrder={copyOrder.copy}
            onPlaylistSettled={playlistOutcome.present}
            onDeleted={() => returnTo('/setlists')}
          />
        }
      >
        {isVoting ? (
          <FoldOnPhone isFolded={headerFold.isFolded}>
            <VoteInProgressBanner setlistId={setlist.id} />
          </FoldOnPhone>
        ) : null}
        {notice === null ? null : (
          <p
            ref={noticeLine}
            role={notice.role}
            className="m-0 mb-2 flex items-center gap-1 text-meta text-ink-soft"
          >
            {notice.brand === null ? null : <BrandLogo brand={notice.brand} size={14} />}
            {t(notice.messageKey)}
          </p>
        )}
        <SetlistViewTabs value={viewChoice.view} onChange={selectView} />
      </PageHeader>
      <SetlistEditor
        setlistId={setlist.id}
        setlistName={displayedName}
        view={viewChoice.view}
        memberId={viewChoice.memberId}
        onSelectMember={(memberId) => showView('my-part', memberId)}
      />
    </section>
  );
}
