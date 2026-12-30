/** @Feature practice-mode */

import { composeClassName } from '../../components/atoms/class-name.utils';
import { hasExtremeName } from '../../lib/title-size.utils';
import { findKnown, indexRows } from '../../lib/found-row.utils';
import { type JSX, useMemo, useState, useSyncExternalStore } from 'react';
import { sayWhenGone } from '../../lib/missing-record.utils';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../../components/molecules/ReadStatus';
import { useReturnTo } from '../../components/molecules/step-back.hook';
import { getCurrentTime, readServerTime, subscribeClock } from '../../clock.store';
import { BottomActions } from '../../components/atoms/BottomActions';
import { Button } from '../../components/atoms/Button';
import { RecordName } from '../../components/atoms/RecordName';
import { PageHeader } from '../../components/molecules/PageHeader';
import { EmptyState } from '../../components/molecules/EmptyState';
import { buildLineupColumn } from '../../components/molecules/lineup-slots.core';
import { NotFoundNotice } from '../../components/molecules/NotFoundNotice';
import { PracticeCurrentSong } from '../../components/organisms/PracticeCurrentSong';
import { PracticeHeader } from '../../components/organisms/PracticeHeader';
import { PracticeNoteSheet } from '../../components/organisms/PracticeNoteSheet';
import { PracticeSongListSheet } from '../../components/organisms/PracticeSongListSheet';
import { RecordingSheetDialogs } from '../../components/organisms/RecordingSheet';
import { useRecordingSheet } from '../../components/organisms/recording-sheet.hook';
import { selectPracticeTakes } from '../../components/organisms/take-list.core';
import { PracticeTakes } from '../../components/organisms/PracticeTakes';
import { indexTransitionComments } from '../../components/organisms/transition-view.core';
import { scrollPageToTop } from '../../lib/page-scroll.adapter';
import { useNavigateTo } from '../../lib/navigation.hook';
import { useStoredPracticePosition } from '../../lib/practice-position.store';
import { useInstrumentsList } from '../../lib/queries/instruments.queries';
import { useMembersList } from '../../lib/queries/members.queries';
import { useSession } from '../../lib/queries/sessions.queries';
import { useEntriesOfSetlists } from '../../lib/queries/setlist-entries.queries';
import { useSetlistsBySession } from '../../lib/queries/setlists.queries';
import { useSongsList } from '../../lib/queries/songs.queries';
import { useTakesOfSession } from '../../lib/queries/takes.queries';
import { useTransitionCommentsList } from '../../lib/queries/transitions.queries';
import { useSessionLabel } from '../../lib/session-label.hook';
import { takeQueue } from '../../lib/take-queue.setup';
import { buildSceneAddressFromPractice } from '../catalog/scene-view.core';
import {
  buildPracticeScreen,
  type PracticeCurrentView,
  buildPracticeSongs,
  describeStoredPosition,
  formatPracticeNextLine,
  isPracticeModeOffered,
  listPracticeSongTitles,
  parseStoredPracticePosition,
  resolvePracticeIndex,
  selectPracticeAnchor,
  serializePracticePosition,
  type StoredPracticePosition,
} from './practice-mode.core';
import { describePracticeReads, selectSongToPractise } from './practice-page.core';
import { buildPracticePath } from './session-page.core';
import { recordProductEvent } from '../../observability/product-event.adapter';

const NO_ROWS: readonly never[] = [];

// @FollowsBlueprint route-detail-page
export function PracticeModePage(): JSX.Element {
  const { t } = useTranslation();
  const { sessionId } = useParams<{ sessionId: string }>();
  if (sessionId === undefined) {
    return (
      <NotFoundNotice
        message={t('sessions.sessionNotFound')}
        backTo="/sessions"
        backLabel={t('sessions.title')}
      />
    );
  }
  return <PracticeMode sessionId={sessionId} />;
}

function PracticeMode({ sessionId }: { readonly sessionId: string }): JSX.Element {
  const { t } = useTranslation();
  const navigateTo = useNavigateTo();
  const returnTo = useReturnTo();
  const labelOf = useSessionLabel();
  const nowEpochMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  const sessionQuery = useSession(sessionId);
  const setlistsQuery = useSetlistsBySession(sessionId);
  const setlists = setlistsQuery.data?.setlists ?? NO_ROWS;
  const setlistEntries = useEntriesOfSetlists(setlists.map((setlist) => setlist.id));
  const songsQuery = useSongsList();
  const membersQuery = useMembersList();
  const instrumentsQuery = useInstrumentsList();
  const commentsQuery = useTransitionCommentsList();
  const takesQuery = useTakesOfSession(sessionId);
  const queued = useSyncExternalStore(takeQueue.subscribe, takeQueue.read, takeQueue.readOnServer);
  const position = useStoredPracticePosition(sessionId);
  const recording = useRecordingSheet();
  const [isSongListOpen, setIsSongListOpen] = useState(false);
  const [openNote, setOpenNote] = useState<PracticeCurrentView | null>(null);
  const [selectedTakeId, setSelectedTakeId] = useState<string | null>(null);
  const [arrival, setArrival] = useState<StoredPracticePosition | null>(null);

  const now = new Date(nowEpochMs);
  const songs = useMemo(
    () => buildPracticeSongs(setlists, setlistEntries.entriesBySetlistId),
    [setlists, setlistEntries.entriesBySetlistId],
  );
  const songsById = useMemo(() => indexRows(songsQuery.data?.songs), [songsQuery.data]);
  const entriesById = useMemo(
    () => indexRows(Object.values(setlistEntries.entriesBySetlistId).flat()),
    [setlistEntries.entriesBySetlistId],
  );
  const transitionNotesByPair = useMemo(
    // eslint-disable-next-line borso/no-default-on-unread-data -- an unread note is not drawn, and no sentence says there is none
    () => indexTransitionComments(commentsQuery.data?.comments ?? NO_ROWS),
    [commentsQuery.data],
  );
  const anchor = selectPracticeAnchor(
    parseStoredPracticePosition(position.storedText),
    arrival,
    now,
  );
  const index = resolvePracticeIndex(songs, anchor, now);
  const shownOnArrival = arrival === null ? describeStoredPosition(songs, index, now) : null;
  if (shownOnArrival !== null) setArrival(shownOnArrival);
  const screen = buildPracticeScreen({
    songs,
    index,
    entriesById,
    songsById,
    transitionNotesByPair,
  });
  const session = sessionQuery.data?.session ?? null;
  const sessionPath = `/sessions/${sessionId}`;

  const { isLoading, songsOutcome } = describePracticeReads({
    session: selectReadOutcome([sessionQuery, songsQuery]),
    setlists: selectReadOutcome([setlistsQuery]),
    entries: setlistEntries.outcome,
  });

  if (isLoading) {
    return (
      <p className="px-4 py-4 text-meta text-ink-soft italic sm:px-9 sm:py-7">
        {t('common.loading')}
      </p>
    );
  }
  if (session === null) {
    return (
      <NotFoundNotice
        message={sayWhenGone(sessionQuery.error, t('sessions.sessionNotFound'))}
        error={sessionQuery.error}
        backTo="/sessions"
        backLabel={t('sessions.title')}
      />
    );
  }

  const sessionLabel = labelOf(session);
  const isOffered = isPracticeModeOffered({ ...session, songCount: songs.length, now });
  const current = selectSongToPractise(screen.current, { isOffered, songsOutcome });
  const noteSheet =
    openNote === null ? null : (
      <PracticeNoteSheet
        key={openNote.entry.id}
        setlistId={openNote.setlistId}
        entry={findKnown(entriesById, openNote.entry.id) ?? openNote.entry}
        songTitle={openNote.title}
        onClose={() => setOpenNote(null)}
      />
    );
  if (current === null) {
    return (
      <>
        <section className="flex flex-col gap-4 px-4 py-4 sm:px-9 sm:py-7">
          <PageHeader
            back={{ to: sessionPath, label: sessionLabel }}
            title={t('practice.title')}
            className="mb-0 sm:mb-0"
          />
          <ReadStatus outcome={songsOutcome}>
            <EmptyState icon="sessions">{t('practice.notOffered')}</EmptyState>
          </ReadStatus>
        </section>
        {noteSheet}
      </>
    );
  }

  const moveTo = (nextIndex: number): void => {
    const stored = serializePracticePosition(songs, nextIndex, now);
    if (stored !== null) position.save(stored);
    setSelectedTakeId(null);
    setIsSongListOpen(false);
    scrollPageToTop();
  };
  const endPractice = (): void => {
    recordProductEvent('practice_mode_ended', { songs_moved_through: screen.position.number });
    position.forget();
    returnTo(sessionPath);
  };
  const recordTake = (): void => {
    const subject = { songId: current.entry.songId, songTitle: current.title, sessionId };
    void recording.start({ ...subject, isFromPracticeMode: true });
  };

  const { rows: takeRows, selectedTake } = selectPracticeTakes({
    sessionTakes: takesQuery.data?.takes ?? NO_ROWS,
    queuedTakes: queued.map((entry) => entry.take),
    sessionId,
    songId: current.entry.songId,
    selectedTakeId,
  });
  const nextLine = formatPracticeNextLine(screen.next);

  return (
    <>
      <section
        data-fits-screen
        className="flex min-h-0 max-w-[720px] flex-1 flex-col gap-2 px-4 pt-2 computer-with-strip:gap-2 computer-with-strip:pt-2 short-screen:gap-1 short-screen:pt-0 low-phone:gap-0.5 sm:gap-4 sm:px-9 sm:pt-7"
      >
        <PracticeHeader
          sessionPath={sessionPath}
          sessionLabel={sessionLabel}
          number={screen.position.number}
          count={screen.position.count}
          setlistName={screen.position.currentSetlistName}
          onEnd={endPractice}
          onOpenSetlist={() => navigateTo(`/setlists/${current.setlistId}`)}
          onOpenSongList={() => setIsSongListOpen(true)}
        />

        <PracticeCurrentSong
          title={current.title}
          artist={current.artist}
          deezerAlbumId={current.deezerAlbumId}
          sourceTracks={current.sourceTracks}
          keyLabel={current.keyLabel}
          capo={current.entry.capo}
          lineupColumn={buildLineupColumn({
            // eslint-disable-next-line borso/no-default-on-unread-data -- a lineup draws the members and instruments it knows, and its no-lineup sentence reads the lineup
            instruments: instrumentsQuery.data?.instruments ?? NO_ROWS,
            lineup: current.lineup,
            // eslint-disable-next-line borso/no-default-on-unread-data -- a lineup draws the members and instruments it knows, and its no-lineup sentence reads the lineup
            members: membersQuery.data?.members ?? NO_ROWS,
          })}
          note={current.entry.notes}
          transitionNote={current.transitionNote}
          chordsTo={buildSceneAddressFromPractice(
            current.entry.songId,
            buildPracticePath(sessionId),
          )}
          onOpenNote={() => setOpenNote(current)}
        />

        <PracticeTakes
          rows={takeRows}
          outcome={selectReadOutcome([takesQuery])}
          selectedTake={selectedTake}
          songTitle={current.title}
          onSelect={setSelectedTakeId}
        />

        {nextLine === null ? null : (
          <p className="m-0 shrink-0 text-meta text-ink-soft">
            <RecordName
              name={t('practice.next', { song: nextLine })}
              namesInSentence={[nextLine]}
              isInList={false}
              className={composeClassName(
                hasExtremeName(nextLine) && 'low-phone-with-strip:line-clamp-1',
              )}
            />
          </p>
        )}

        {isSongListOpen ? (
          <PracticeSongListSheet
            songs={listPracticeSongTitles(songs, songsById)}
            currentIndex={index}
            onPick={moveTo}
            onClose={() => setIsSongListOpen(false)}
          />
        ) : null}
        <RecordingSheetDialogs controller={recording} />

        <BottomActions>
          {screen.position.isLast ? (
            <Button icon="check" variant="secondary" labelDisplay="wide-only" onClick={endPractice}>
              {t('practice.end')}
            </Button>
          ) : (
            <Button
              icon="chevR"
              variant="secondary"
              labelDisplay="wide-only"
              disabled={recording.view.isOpen}
              onClick={() => moveTo(index + 1)}
            >
              {t('practice.nextSong')}
            </Button>
          )}
          <Button
            icon="mic"
            variant="primary"
            disabled={recording.view.isOpen}
            onClick={recordTake}
          >
            {t('practice.recordTake')}
          </Button>
        </BottomActions>
      </section>
      {noteSheet}
    </>
  );
}
