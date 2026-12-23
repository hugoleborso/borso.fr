/** @Feature sessions */

import { selectUpcomingConcerts } from '@domain/upcoming-concerts.core';
import { type JSX, useMemo, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { type ScreenRead, selectReadOutcome } from '../../lib/read-outcome.utils';
import { followSaving } from '../../lib/outbox-saving.setup';
import { readChosenId } from '../../lib/queries/chosen-identifier.store';
import { getCurrentTime, readServerTime, subscribeClock } from '../../clock.store';
import { selectChangeFailure, unlessSetAside } from '../../lib/change-set-aside.utils';
import { formatSessionDateTime } from '../../lib/formatters.utils';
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
  listSessionViews,
  readSessionView,
  SESSION_VIEW_PARAM,
  type SessionView,
  selectSessionPills,
} from '../../routes/sessions/session-page.core';
import { Button } from '../atoms/Button';
import { ButtonLink } from '../atoms/ButtonLink';
import { FailureNotice } from '../molecules/FailureNotice';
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
import { ConcertReadView } from './ConcertReadView';
import { ConcertRegistrationsCard } from './ConcertRegistrationsCard';
import { SessionSetlistPreviews } from './SessionSetlistPreviews';
import { SessionTakes } from './SessionTakes';
import { SessionTasks } from './SessionTasks';
import { SetlistSongPicker } from './SetlistSongPicker';

export interface SessionDetailProps {
  readonly session: SessionRecord;
  readonly members: readonly ListedMember[];
  readonly sessions: readonly ListedSession[];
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
  const songsQuery = useSongsList();
  const nowEpochMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  const [editingConcert, setEditingConcert] = useState(false);
  const [setlistFailure, setSetlistFailure] = useState<string | null>(null);
  const [setlistChooser, setSetlistChooser] = useState<SetlistChooser>('closed');
  const [pickingInto, setPickingInto] = useState<CreatedSetlist | null>(null);
  const [isChoosingSongs, setIsChoosingSongs] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const friendsCounts = useMemo(() => parseFriendsCounts(session.friendsCountPerMember), [session]);
  const concertFormInitial = useMemo<ConcertEditFormPayload>(
    () => ({
      venue: session.venue ?? '',
      capacity: session.capacity === null ? '' : String(session.capacity),
      friends: friendsCounts,
    }),
    [session, friendsCounts],
  );
  const upcomingConcerts = useMemo(
    () => selectUpcomingConcerts(sessions, nowEpochMs),
    [sessions, nowEpochMs],
  );
  const friendsTotal = Object.values(friendsCounts).reduce((total, value) => total + value, 0);
  const isPractice = session.kind === 'practice';
  const songs = songsQuery.data?.songs ?? NO_ROWS;
  const practiceSongs = usePracticeSongs(isPractice, setlists, songs);
  const setlistsOutcome = selectReadOutcome([props.setlistsRead]);
  const practiceSongsOutcome = setlistsOutcome === 'read' ? practiceSongs.outcome : setlistsOutcome;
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
    setEditingConcert(true);
    showView('details');
  };

  const saveConcertDetails = (payload: ConcertEditFormPayload): void => {
    if (session.kind !== 'concert') return;
    const trimmedVenue = payload.venue.trim();
    const trimmedCapacity = payload.capacity.trim();
    followSaving(
      updateSession.mutateAsync({
        id: session.id,
        ...(trimmedVenue.length > 0 ? { venue: trimmedVenue } : {}),
        ...(trimmedCapacity.length > 0 ? { capacity: Number(trimmedCapacity) } : {}),
        friendsCountPerMember: payload.friends,
      }),
      {
        onSaved: () => setEditingConcert(false),
        onError: () => undefined,
      },
    );
  };

  const setPreparedConcert = (concertId: string | null): void => {
    if (session.kind !== 'practice') return;
    updateSession.mutate({ id: session.id, preparedConcertId: concertId });
  };

  const sessionLabel = labelOf(session);
  const addSongsToNewSetlist = (): void => {
    const setlist = { name: sessionLabel, sessionId: session.id };
    followSaving(createSetlist.mutateAsync(setlist), {
      onSaved: () => setPickingInto({ id: readChosenId(setlist), name: setlist.name }),
      onError: unlessSetAside(() => setSetlistFailure(t('setlist.failure.create'))),
      asker: 'page',
    });
  };

  const createSetlistFromChooser = (): void => {
    setSetlistChooser('closed');
    addSongsToNewSetlist();
  };

  const shownError = setlistFailure ?? orderSongs.failure;
  const formattedDate = formatSessionDateTime(session.date, i18n.language);
  const sessionFacts = selectSessionFacts({
    isConcert,
    capacity: session.capacity,
    guestCount: friendsTotal,
    capacityLabel: t('sessions.capacity'),
    guestsLabel: t('sessions.friendsCount').toLowerCase(),
  });
  const titleText = isConcert ? (session.venue ?? formattedDate) : t('sessions.kindPractice');

  const detailsPanel = isConcert ? (
    editingConcert ? (
      <ConcertEditForm
        key={session.id}
        members={members}
        initial={concertFormInitial}
        onSubmit={saveConcertDetails}
        onCancel={() => setEditingConcert(false)}
      />
    ) : (
      <ConcertReadView
        session={session}
        friendsCard={<ConcertFriendsCard session={session} members={members} />}
        gearCard={<ConcertGearCard sessionId={session.id} />}
      />
    )
  ) : isPickerShown ? (
    <PracticeReadView
      session={session}
      upcomingConcerts={upcomingConcerts}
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
        onAddSetlist={() => setSetlistChooser('add')}
        onAttachSetlist={() => setSetlistChooser('attach')}
      />
    ),
    songs: <PracticeSongList songs={practiceSongs.songs} outcome={practiceSongsOutcome} />,
    tasks: <SessionTasks sessionId={session.id} />,
    takes: <SessionTakes sessionId={session.id} />,
    details: detailsPanel,
    public: isConcert ? <ConcertPublicPagePanel sessionId={session.id} /> : null,
    registrations: isConcert ? <ConcertRegistrationsCard sessionId={session.id} /> : null,
  };

  return (
    <section className="flex max-w-[960px] flex-col gap-5 px-4 py-4 sm:px-9 sm:py-7">
      <PageHeader
        back={{ to: '/sessions', label: t('sessions.title') }}
        crumb={t(isConcert ? 'sessions.kindConcert' : 'sessions.kindPractice')}
        title={titleText}
        subtitle={[formattedDate, ...sessionFacts].join(' · ')}
        className="mb-0 sm:mb-0 lg:mb-0"
        actions={
          isConcert && !editingConcert ? (
            <>
              <ButtonLink
                variant="secondary"
                icon="audience"
                to={`/sessions/${session.id}/audience`}
              >
                {t('audience.panelTitle')}
              </ButtonLink>
              <Button variant="secondary" onClick={editConcert} icon="edit">
                {t('common.edit')}
              </Button>
            </>
          ) : null
        }
      >
        <SessionViewTabs views={views} value={view} onChange={showView} />
      </PageHeader>

      <FailureNotice changeError={selectChangeFailure([updateSession])} />
      {shownError === null ? null : (
        <p className="m-0 text-meta text-danger" role="alert">
          {shownError}
        </p>
      )}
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
        songs={songs}
        areSongsRead={songsQuery.data !== undefined}
        setlistSongIds={NO_SONG_IDS}
        onClose={() => setPickingInto(null)}
        onAdded={() => navigateTo(`/setlists/${pickingInto?.id ?? ''}`)}
      />

      {isChoosingSongs ? (
        <PracticeSongsSheet
          practice={session}
          setlistName={sessionLabel}
          sessions={sessions}
          practiceSetlists={setlists}
          practiceSongs={practiceSongs}
          onClose={() => setIsChoosingSongs(false)}
        />
      ) : null}
      <SessionPrimaryActions
        pills={pills}
        isAddingSetlist={createSetlist.isPending}
        onAddSetlist={addSongsToNewSetlist}
        onChooseSongs={() => setIsChoosingSongs(true)}
        orderSongs={orderSongs}
      />
    </section>
  );
}
