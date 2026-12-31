/** @Feature sessions */

import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import { type JSX, useMemo, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { replaceOpened } from '../../lib/form-values.utils';
import { useSearchParams } from 'react-router-dom';
import { type ScreenRead, selectReadOutcome } from '../../lib/read-outcome.utils';
import { followSaving } from '../../lib/saving-follow-up.setup';
import { getCurrentTime, readServerTime, subscribeClock } from '../../clock.store';
import { formatSessionDateTime } from '../../lib/formatters.utils';
import { isListedRecordGone } from '../../lib/missing-record.utils';
import { useNavigateTo } from '../../lib/navigation.hook';
import type { ListedMember } from '../../lib/queries/members.queries';
import {
  type ListedSession,
  type SessionRecord,
  useUpdateSession,
} from '../../lib/queries/sessions.queries';
import { type SetlistSummary, useCreateSetlist } from '../../lib/queries/setlists.queries';
import { useSongsList } from '../../lib/queries/songs.queries';
import { useSessionLabel } from '../../lib/session-label.hook';
import { parseFriendsCounts } from '../../routes/sessions/friends-count.core';
import { isPracticeModeOffered } from '../../routes/sessions/practice-mode.core';
import { selectSessionFacts } from '../../routes/sessions/session-facts.core';
import {
  isPreparedConcertPickerShown,
  listPreparableConcerts,
  listSessionViews,
  readSessionView,
  SESSION_VIEW_PARAM,
  type SessionView,
  selectSessionPills,
} from '../../routes/sessions/session-page.core';
import { ConcertHeaderActions } from '../molecules/ConcertHeaderActions';
import { PageHeader } from '../molecules/PageHeader';
import { PracticeReadView } from '../molecules/PracticeReadView';
import { SessionPrimaryActions } from '../molecules/SessionPrimaryActions';
import { SessionViewTabs } from '../molecules/SessionViewTabs';
import { AttachSetlistDialog } from './AttachSetlistDialog';
import { PracticeSongList } from './PracticeSongList';
import { PracticeSongsSheet } from './PracticeSongsSheet';
import { useOrderPracticeSongs, usePracticeSongs } from './practice-songs.hook';
import { ConcertEditForm, type ConcertEditFormPayload } from './ConcertEditForm';
import { ConcertFriendsCard } from './ConcertFriendsCard';
import { ConcertGearCard } from './ConcertGearCard';
import { ConcertPublicPagePanel } from './ConcertPublicPagePanel';
import { ConcertRegistrationsCard } from './ConcertRegistrationsCard';
import { describeSessionDetail } from './session-detail.core';
import { SessionSetlistPreviews } from './SessionSetlistPreviews';
import { SessionTakes } from './SessionTakes';
import { SessionTasks } from './SessionTasks';
import { SetlistSongPicker } from './SetlistSongPicker';
import {
  describeConcertChange,
  startConcertForm,
} from '../../routes/sessions/concert-details.core';
import { useNewRecordId } from '../molecules/new-record-id.hook';

export interface SessionDetailProps {
  readonly session: SessionRecord;
  readonly members: readonly ListedMember[];
  readonly sessions: readonly ListedSession[] | undefined;
  readonly setlists: readonly SetlistSummary[];
  readonly setlistsRead: ScreenRead;
}

interface CreatedSetlist {
  readonly id: string;
  readonly name: string;
}

type SetlistChooser = 'closed' | 'attach' | 'add';

const CHOOSER_OPENNESS: Readonly<Record<SetlistChooser, boolean>> = {
  closed: false,
  attach: true,
  add: true,
};
const DOES_CHOOSER_OFFER_NEW: Readonly<Record<SetlistChooser, boolean>> = {
  closed: false,
  attach: false,
  add: true,
};

const NO_ROWS: readonly never[] = [];
const NO_SONG_IDS: readonly string[] = [];

// @FollowsBlueprint organism-query-owning
export function SessionDetail(props: SessionDetailProps): JSX.Element {
  const { session, members, sessions, setlists } = props;
  const { t, i18n } = useTranslation();
  const navigateTo = useNavigateTo();
  const labelOf = useSessionLabel();
  const updateSession = useUpdateSession();
  const createSetlist = useCreateSetlist();
  const newSetlist = useNewRecordId();
  const isCreatingSetlist = useIsSending(createSetlist.sends, { id: newSetlist.id });
  const songsQuery = useSongsList();
  const nowEpochMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  const [editedSession, setEditedSession] = useState<SessionRecord | null>(null);
  const isEditRequested = editedSession !== null;
  const [pinnedArea, setPinnedArea] = useState<HTMLElement | null>(null);
  const [setlistChooser, setSetlistChooser] = useState<SetlistChooser>('closed');
  const [pickingInto, setPickingInto] = useState<CreatedSetlist | null>(null);
  const [isChoosingSongs, setIsChoosingSongs] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const friendsCounts = useMemo(() => parseFriendsCounts(session.friendsCountPerMember), [session]);
  const sessionSeen = editedSession ?? session;
  const concertFormInitial = useMemo(() => startConcertForm(sessionSeen), [sessionSeen]);
  const preparableConcerts = useMemo(
    () =>
      sessions === undefined
        ? null
        : listPreparableConcerts(sessions, session.preparedConcertId, nowEpochMs),
    [sessions, session.preparedConcertId, nowEpochMs],
  );
  const friendsTotal = Object.values(friendsCounts).reduce((total, value) => total + value, 0);
  const isPractice = session.kind === 'practice';
  const practiceSongs = usePracticeSongs(isPractice, setlists, songsQuery.data?.songs);
  const setlistsOutcome = selectReadOutcome([props.setlistsRead]);
  const practiceSongsOutcome = setlistsOutcome === 'read' ? practiceSongs.outcome : setlistsOutcome;
  const namesOutcome = selectReadOutcome([props.setlistsRead, songsQuery]);
  const practiceListOutcome = namesOutcome === 'read' ? practiceSongs.outcome : namesOutcome;
  const orderSongs = useOrderPracticeSongs(session, setlists, practiceSongs);
  const now = new Date(nowEpochMs);
  const isPickerShown = isPreparedConcertPickerShown({
    sessionDate: session.date,
    preparedConcertId: session.preparedConcertId ?? null,
    now,
  });

  const isConcert = session.kind === 'concert';
  const views = listSessionViews({ isConcert, isPractice, isPickerShown });
  const view = readSessionView(searchParams.get(SESSION_VIEW_PARAM), views);
  const showView = (nextView: SessionView): void => {
    setSearchParams({ [SESSION_VIEW_PARAM]: nextView }, { replace: true });
  };
  const { isEditingConcert, isFillingScreen, areConcertActionsShown } = describeSessionDetail({
    isConcert,
    view,
    isEditRequested,
  });
  const pills = selectSessionPills({
    isLoading: practiceSongsOutcome !== 'read',
    isPractice,
    sessionId: session.id,
    firstSetlistId: setlists[0]?.id ?? null,
    isPracticeModeOffered: isPracticeModeOffered({
      kind: session.kind,
      date: session.date,
      songCount: setlists.reduce((total, setlist) => total + setlist.songCount, 0),
      now,
    }),
    practiceSongCount: practiceSongs.songIds.length,
    view,
  });

  const editConcert = (): void => {
    setEditedSession(session);
    showView('details');
  };

  const saveConcertDetails = (payload: ConcertEditFormPayload): void => {
    if (session.kind !== 'concert') return;
    const typed = describeConcertChange(payload, sessionSeen);
    const sentSession = { ...sessionSeen, ...typed };
    setEditedSession(sentSession);
    followSaving(updateSession.mutateAsync({ id: session.id, ...typed, seen: sessionSeen }), {
      onSaved: () => setEditedSession(null),
      onError: () =>
        setEditedSession((current) => replaceOpened(current, sentSession, sessionSeen)),
    });
  };

  const setPreparedConcert = (concertId: string | null): void => {
    if (session.kind !== 'practice') return;
    updateSession.mutate({ id: session.id, preparedConcertId: concertId, seen: 'as-shown' });
  };

  const sessionLabel = labelOf(session);
  const addSongsToNewSetlist = (): void => {
    const setlist = { id: newSetlist.id, name: sessionLabel, sessionId: session.id };
    const creating = createSetlist.mutateAsync(setlist);
    void creating.then(newSetlist.renew, () => undefined);
    followSaving(creating, {
      onSaved: () => setPickingInto({ id: setlist.id, name: setlist.name }),
      onError: () => undefined,
      asker: 'page',
    });
  };

  const createSetlistFromChooser = (): void => {
    setSetlistChooser('closed');
    addSongsToNewSetlist();
  };

  const formattedDate = formatSessionDateTime(session.date, i18n.language);
  const sessionFacts = selectSessionFacts({
    isConcert,
    capacity: session.capacity,
    guestCount: friendsTotal,
    capacityLabel: t('sessions.capacity'),
    guestsLabel: t('sessions.friendsExpectedFact', { count: friendsTotal }),
  });
  const titleText = isConcert ? (session.venue ?? formattedDate) : t('sessions.kindPractice');

  const detailsPanel = isConcert ? (
    isEditingConcert ? (
      <ConcertEditForm
        key={session.id}
        members={members}
        initial={concertFormInitial}
        onSubmit={saveConcertDetails}
        onCancel={() => setEditedSession(null)}
      />
    ) : (
      <div className="flex min-h-0 flex-col gap-2 sm:gap-3">
        <ConcertFriendsCard session={session} members={members} />
        <ConcertGearCard sessionId={session.id} />
      </div>
    )
  ) : isPickerShown && preparableConcerts !== null ? (
    <PracticeReadView
      session={session}
      concerts={preparableConcerts}
      isPreparedConcertGone={isListedRecordGone(
        sessions ?? NO_ROWS,
        session.preparedConcertId ?? '',
      )}
      onChangePreparedConcert={setPreparedConcert}
      language={i18n.language}
    />
  ) : null;
  const panelByView: Readonly<Record<SessionView, JSX.Element | null>> = {
    setlist: (
      <SessionSetlistPreviews
        sessionId={session.id}
        setlists={setlists}
        outcome={setlistsOutcome}
        isEmpty={pills.isAddSetlistShown}
        onAttachSetlist={() => setSetlistChooser('attach')}
      />
    ),
    songs: <PracticeSongList songs={practiceSongs.songs} outcome={practiceListOutcome} />,
    tasks: <SessionTasks sessionId={session.id} pinnedArea={pinnedArea} />,
    takes: <SessionTakes sessionId={session.id} />,
    details: detailsPanel,
    public: isConcert ? <ConcertPublicPagePanel sessionId={session.id} /> : null,
    registrations: isConcert ? (
      <ConcertRegistrationsCard sessionId={session.id} pinnedArea={pinnedArea} />
    ) : null,
  };

  return (
    <section
      data-fits-screen={isFillingScreen ? true : undefined}
      className="flex max-w-[960px] flex-col gap-5 px-4 py-4 low-phone:py-2 low-phone-with-strip:py-0.5 data-[fits-screen]:min-h-0 data-[fits-screen]:flex-1 data-[fits-screen]:low-phone:gap-2 max-sm:data-[fits-screen]:py-2 max-sm:has-[form]:py-2 sm:px-9 sm:py-7 in-[html:has([data-top-strip])]:not-data-[fits-screen]:gap-2 in-[html:has([data-top-strip])]:not-data-[fits-screen]:py-2"
    >
      <PageHeader
        back={{ to: '/sessions', label: t('sessions.title') }}
        crumb={t(isConcert ? 'sessions.kindConcert' : 'sessions.kindPractice')}
        title={titleText}
        subtitle={[formattedDate, ...sessionFacts].join(' · ')}
        className="mb-0 sm:mb-0 lg:mb-0"
        isTightOnLowPhone
        actions={
          areConcertActionsShown ? (
            <ConcertHeaderActions sessionId={session.id} onEdit={editConcert} />
          ) : null
        }
      >
        {isEditingConcert ? undefined : (
          <>
            <SessionViewTabs views={views} value={view} onChange={showView} />
            <div ref={setPinnedArea} />
          </>
        )}
      </PageHeader>

      {panelByView[view]}

      {CHOOSER_OPENNESS[setlistChooser] ? (
        <AttachSetlistDialog
          sessionId={session.id}
          onClose={() => setSetlistChooser('closed')}
          onCreateNew={DOES_CHOOSER_OFFER_NEW[setlistChooser] ? createSetlistFromChooser : null}
        />
      ) : null}
      <SetlistSongPicker
        open={pickingInto !== null}
        setlistId={pickingInto?.id ?? ''}
        setlistName={pickingInto?.name ?? ''}
        songs={songsQuery.data?.songs ?? NO_ROWS}
        areSongsRead={songsQuery.data !== undefined}
        setlistSongIds={NO_SONG_IDS}
        onClose={() => setPickingInto(null)}
        onAdded={() => navigateTo(`/setlists/${pickingInto?.id ?? ''}`)}
      />

      {isChoosingSongs ? (
        <PracticeSongsSheet
          practice={session}
          setlistName={sessionLabel}
          practiceSetlists={setlists}
          practiceSongs={practiceSongs}
          onClose={() => setIsChoosingSongs(false)}
        />
      ) : null}
      <SessionPrimaryActions
        pills={pills}
        isAddingSetlist={isCreatingSetlist}
        onAddSetlist={addSongsToNewSetlist}
        onAddAnotherSetlist={() => setSetlistChooser('add')}
        onChooseSongs={() => setIsChoosingSongs(true)}
        orderSongs={orderSongs}
      />
    </section>
  );
}
