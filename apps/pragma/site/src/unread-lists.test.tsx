// @vitest-environment jsdom
import { FailureNotice } from './components/organisms/FailureNotice';
import { onlineManager, type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import './i18n/i18n.setup';
import { memberKeys } from './lib/queries/members.queries';
import { meKeys } from './lib/queries/me.queries';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from './lib/queries/queries.test-utils';
import { sessionKeys } from './lib/queries/sessions.queries';
import { votingKeys } from './lib/queries/voting.queries';
import { setlistKeys } from './lib/queries/setlists.queries';
import { songKeys } from './lib/queries/songs.queries';
import { CompositionsPage } from './routes/compos/CompositionsPage';
import { TasksPage } from './routes/band/TasksPage';
import { CatalogPage } from './routes/catalog/CatalogPage';
import { SongDetailPage } from './routes/catalog/SongDetailPage';
import { SetlistAudiencePage } from './routes/setlists/SetlistAudiencePage';
import { SetlistVotePage } from './routes/setlists/SetlistVotePage';
import { VotePage } from './routes/vote/VotePage';
import { taskKeys } from './lib/queries/tasks.queries';
import { ConcertGearCard } from './components/organisms/ConcertGearCard';
import { MemberEditForm } from './components/organisms/MemberEditForm';
import { SetlistSongPicker } from './components/organisms/SetlistSongPicker';
import { HomePage } from './routes/home/HomePage';
import { ImprovementsPage } from './routes/improvements/ImprovementsPage';
import { InspirationsPage } from './routes/inspirations/InspirationsPage';
import { MembersPage } from './routes/members/MembersPage';
import { PracticeModePage } from './routes/sessions/PracticeModePage';
import { SessionDetailPage } from './routes/sessions/SessionDetailPage';
import { SetlistEditorPage } from './routes/setlists/SetlistEditorPage';
import { SetlistScenePage } from './routes/setlists/SetlistScenePage';
import { SetlistsPage } from './routes/setlists/SetlistsPage';
import { AssistantGrantList } from './components/organisms/AssistantGrantList';
import { AttachSetlistDialog } from './components/organisms/AttachSetlistDialog';
import { ConcertFriendsCard } from './components/organisms/ConcertFriendsCard';
import { ConcertRegistrationsCard } from './components/organisms/ConcertRegistrationsCard';
import { InspirationPickerSheet } from './components/organisms/InspirationPickerSheet';
import { MasteryMatrix } from './components/organisms/MasteryMatrix';
import { PracticeSongsSheet } from './components/organisms/PracticeSongsSheet';
import { SessionSetlistPreview } from './components/organisms/SessionSetlistPreview';
import { SessionTakes } from './components/organisms/SessionTakes';
import { SessionTasks } from './components/organisms/SessionTasks';
import { SetlistSourcesPanel } from './components/organisms/SetlistSourcesPanel';
import { SongTakes } from './components/organisms/SongTakes';
import { TakeSheet } from './components/organisms/TakeSheet';

const READ_FAILED = 'The latest data could not be loaded. Check the connection.';
const ROW_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_ID = '22222222-2222-4222-8222-222222222222';
const TOMORROW = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
const PRACTICE = {
  id: ROW_ID,
  kind: 'practice',
  date: TOMORROW,
  venue: null,
  capacity: null,
  friendsCountPerMember: {},
  preparedConcertId: null,
};
const TAKE = {
  id: ROW_ID,
  songId: 'song-1',
  sessionId: null,
  objectKey: 'takes/1',
  durationSeconds: 12,
  recordedAt: TOMORROW,
  authorName: null,
  memberId: ROW_ID,
  contentType: 'audio/mp4',
  createdAt: TOMORROW,
  commentCount: 0,
} as const;
const ignore = (): void => undefined;

function keepPractice(queryClient: QueryClient): void {
  queryClient.setQueryData(sessionKeys.byId(ROW_ID), { session: PRACTICE });
  queryClient.setQueryData(sessionKeys.list(), { sessions: [PRACTICE] });
  queryClient.setQueryData(memberKeys.list(), { members: [] });
  queryClient.setQueryData(songKeys.list(), { songs: [] });
}

function keepSetlist(queryClient: QueryClient): void {
  const setlist = { id: ROW_ID, name: 'Le Petit Bain', kind: null, status: null };
  queryClient.setQueryData(setlistKeys.detail(ROW_ID), { setlist });
}

const SETLIST = {
  id: ROW_ID,
  name: 'Le Petit Bain',
  kind: null,
  status: 'locked',
  sessionIds: [ROW_ID],
  songIds: [],
  songCount: 0,
} as const;
const FRIENDS_CARD = <ConcertFriendsCard session={{ ...PRACTICE, capacity: 100 }} members={[]} />;

function keepSetlistEntries(queryClient: QueryClient): void {
  keepSetlist(queryClient);
  const entry = {
    id: ROW_ID,
    setlistId: ROW_ID,
    songId: ROW_ID,
    position: 0,
    notes: '',
    lineupOverride: null,
  };
  queryClient.setQueryData(setlistKeys.entriesOf(ROW_ID), { entries: [entry] });
}

function keepVoteBoard(queryClient: QueryClient): void {
  keepSetlist(queryClient);
  queryClient.setQueryData(votingKeys.board(ROW_ID), {
    status: 'voting',
    targetSongCount: 12,
    budget: { total: 10, spent: 0, remaining: 10 },
    tallies: [],
    lastScoredAt: null,
  });
}

function keepSong(queryClient: QueryClient): void {
  const song = {
    id: ROW_ID,
    title: 'Naima',
    artist: 'John Coltrane',
    status: 'ready',
    notes: '',
    structureNotes: '',
    gimmickNotes: '',
    sourceTracks: [],
    defaultLineup: {},
    charts: [],
    links: [],
  };
  queryClient.setQueryData(songKeys.byId(ROW_ID), { song });
}

function renderOffline(
  screenElement: JSX.Element,
  keep: (queryClient: QueryClient) => void = ignore,
): void {
  const queryClient = createIsolatedQueryClient();
  keep(queryClient);
  render(
    <QueryClientProvider client={queryClient}>
      <FailureNotice />
      <MemoryRouter initialEntries={[`/${ROW_ID}?view=songs`]}>
        <Routes>
          <Route path={selectScreenPath(screenElement)} element={screenElement} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const SETLIST_SCREENS: ReadonlySet<unknown> = new Set([
  SetlistEditorPage,
  SetlistScenePage,
  SetlistVotePage,
  SetlistAudiencePage,
]);

function selectScreenPath({ type }: JSX.Element): string {
  if (type === SongDetailPage) return '/:songId';
  return SETLIST_SCREENS.has(type) ? '/:setlistId' : '/:sessionId';
}

const PRACTICE_SONGS_SHEET = (
  <PracticeSongsSheet
    practice={PRACTICE}
    setlistName="Practice"
    practiceSetlists={[]}
    practiceSongs={{
      entriesBySetlistId: {},
      outcome: 'read',
      songsById: {},
      songIds: [],
      songs: [],
    }}
    onClose={ignore}
  />
);

// @FollowsBlueprint test-component-render
describe('a list that was never read, with no network', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    onlineManager.setOnline(false);
    HTMLDialogElement.prototype.showModal = ignore;
    Element.prototype.scrollIntoView = ignore;
    stub = stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));
  });

  afterEach(() => {
    cleanup();
    onlineManager.setOnline(true);
    stub?.restore();
  });

  it.each([
    ['compositions', <CompositionsPage />, 'No composition yet.'],
    ['inspirations', <InspirationsPage />, 'No inspiration yet.'],
    ['improvements', <ImprovementsPage />, 'Nothing here yet.'],
    ['setlists', <SetlistsPage />, 'No setlist yet'],
    ['sessions on the home page', <HomePage />, 'session ahead'],
    ['takes of a session', <SessionTakes sessionId={ROW_ID} />, 'No take recorded'],
    [
      'tasks of a session',
      <SessionTasks sessionId={ROW_ID} pinnedArea={null} />,
      'No task for this session yet.',
    ],
    [
      'takes of a song',
      <SongTakes songId="song-1" songTitle="Naima" selectedTakeId={null} onSelectTake={ignore} />,
      'No take of this song yet.',
    ],
    [
      'comments of a take',
      <TakeSheet take={TAKE} songTitle="Naima" onClose={ignore} />,
      'No comment yet.',
    ],
    [
      'sign-ups of a concert',
      <ConcertRegistrationsCard sessionId={ROW_ID} pinnedArea={null} />,
      'Nobody has signed up yet.',
    ],
    [
      'friends of a concert',
      <ConcertFriendsCard session={{ ...PRACTICE, capacity: 100 }} members={[]} />,
      'no such sentence',
    ],
    [
      'mastery of the members',
      <MasteryMatrix members={[]} instruments={[]} outcome="unread" />,
      'no such sentence',
    ],
    ['assistants', <AssistantGrantList />, 'No assistant connected yet.'],
    [
      'setlists to attach',
      <AttachSetlistDialog sessionId={ROW_ID} onClose={ignore} onCreateNew={null} />,
      'already attached',
    ],
    [
      'setlists to add songs from',
      <SetlistSourcesPanel
        setlistId={ROW_ID}
        setlistSongIds={[]}
        songsById={{}}
        pickedSetlistIds={[]}
        pickedSongIds={[]}
        isDisabled={false}
        onToggleSetlist={ignore}
        onToggleSong={ignore}
      />,
      'No other setlist',
    ],
    [
      'songs of a setlist preview',
      <SessionSetlistPreview setlistId={ROW_ID} setlistName="Le Petit Bain" menuItems={[]} />,
      '0 songs',
    ],
    ['concerts of the practice song picker', PRACTICE_SONGS_SHEET, 'No concert matches.'],
  ])('says so for the %s, never that there is nothing', async (_case, element, emptySentence) => {
    renderOffline(element);
    expect(await screen.findAllByText(READ_FAILED)).toHaveLength(1);
    expect(document.body.textContent).not.toContain(emptySentence);
  });

  it.each([
    ['songs of a practice', <SessionDetailPage />, keepPractice, 'No songs chosen'],
    ['songs of the practice mode', <PracticeModePage />, keepPractice, 'practice mode opens'],
    ['songs of a setlist', <SetlistEditorPage />, keepSetlist, 'No song in this set yet.'],
    ['songs of a setlist on stage', <SetlistScenePage />, keepSetlist, 'No song in this set yet.'],
    [
      'setlist of the next session on the home page',
      <HomePage />,
      keepPractice,
      'No setlist on this session yet.',
    ],
    [
      'own tasks on the home page',
      <HomePage />,
      (queryClient: QueryClient) => {
        queryClient.setQueryData(sessionKeys.list(), { sessions: [] });
        queryClient.setQueryData(meKeys.profile(), { memberId: ROW_ID, firstName: 'Ada' });
      },
      'No open task',
    ],
  ])('says so for the %s, on a record it holds', async (_case, element, keep, emptySentence) => {
    renderOffline(element, keep);
    expect((await screen.findAllByText(READ_FAILED)).length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toContain(emptySentence);
  });

  it.each([
    ['catalogue', <CatalogPage />, ignore, 'No songs yet.'],
    ['own tasks', <TasksPage />, ignore, 'Nothing on my list.'],
    [
      'own tasks when only the profile is unread',
      <TasksPage />,
      (queryClient: QueryClient) => queryClient.setQueryData(taskKeys.list(), { tasks: [] }),
      'Nothing on my list.',
    ],
    [
      'inspirations to place on a sketch',
      <InspirationPickerSheet
        inspirations={[]}
        outcome="unread"
        onPick={ignore}
        onCreate={ignore}
        onClose={ignore}
      />,
      ignore,
      'The library is empty.',
    ],
    ['gear of a concert', <ConcertGearCard sessionId={ROW_ID} />, ignore, 'Nothing listed yet.'],
    ['sign-ups counted per member', FRIENDS_CARD, ignore, '0 registered'],
    [
      'sessions of a setlist on its audience page',
      <SetlistAudiencePage />,
      keepSetlist,
      'Attached to no session',
    ],
    [
      'sessions in the list of setlists',
      <SetlistsPage />,
      (queryClient: QueryClient) =>
        queryClient.setQueryData(setlistKeys.list(), { setlists: [SETLIST] }),
      'Attached to no session',
    ],
    ['votes of a setlist', <SetlistVotePage />, keepSetlist, 'Nobody has scored a song yet.'],
    ['vote of a setlist, open or not', <SetlistVotePage />, keepSetlist, 'Open a vote'],
    [
      'songs to score',
      <SetlistVotePage />,
      keepVoteBoard,
      'You have been through the whole catalogue.',
    ],
    ['round of a concert', <VotePage />, ignore, 'No vote is open'],
    ['setlists of a song', <SongDetailPage />, keepSong, 'In no setlist'],
    ['lineup of a song', <SongDetailPage />, keepSong, 'No lineup'],
    ['charts of a setlist on stage', <SetlistScenePage />, keepSetlistEntries, 'No ChordPro chart'],
    [
      'songs of a held setlist',
      <SetlistEditorPage />,
      keepSetlistEntries,
      'No song in this set yet.',
    ],
    [
      'songs to add to a setlist',
      <SetlistSongPicker
        open
        setlistId={ROW_ID}
        setlistName="Le Petit Bain"
        songs={[]}
        areSongsRead={false}
        setlistSongIds={[]}
        onClose={ignore}
      />,
      ignore,
      'Every song is already in this setlist.',
    ],
    [
      'own tasks on the home page while the profile is unread',
      <HomePage />,
      (queryClient: QueryClient) => {
        queryClient.setQueryData(sessionKeys.list(), { sessions: [] });
        queryClient.setQueryData(taskKeys.list(), { tasks: [] });
      },
      'No open task',
    ],
    [
      'instruments of a member',
      <MemberEditForm
        mode="edit"
        initialValues={{ firstName: 'Ada', color: '#112233' }}
        instruments={[]}
        assignedInstrumentIds={[]}
        areInstrumentsRead={false}
        onSave={ignore}
        onCancel={ignore}
        onInstrumentsChanged={ignore}
      />,
      ignore,
      'No instruments assigned',
    ],
  ])('never says there is nothing for the %s', (_case, element, keep, emptySentence) => {
    renderOffline(element, keep);
    expect(document.body.textContent).not.toContain(emptySentence);
  });

  it('never says there is nothing for the lineup of a setlist whose members are unread', () => {
    renderOffline(<SetlistEditorPage />, (queryClient) => {
      keepSetlistEntries(queryClient);
      queryClient.setQueryData(songKeys.list(), { songs: [] });
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Lineup' }));
    expect(document.body.textContent).not.toContain('Nobody plays in this setlist');
  });

  it('never says there is nothing for the tasks of everyone', () => {
    renderOffline(<TasksPage />);
    fireEvent.click(screen.getByRole('tab', { name: 'Everyone' }));
    expect(document.body.textContent).not.toContain('Nothing on this list.');
  });

  it('says so for the mastery of the members on their page', async () => {
    renderOffline(<MembersPage />);
    fireEvent.click(screen.getByRole('tab', { name: 'Mastery' }));
    expect(await screen.findByText(READ_FAILED)).toBeTruthy();
  });

  it('offers no song of a practice to save while the picked setlists are unread', async () => {
    renderOffline(PRACTICE_SONGS_SHEET);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText(READ_FAILED)).toBeTruthy();
    expect(document.body.textContent).not.toContain('No song in the picked concerts and setlists.');
    expect(screen.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', true);
  });
});

// @FollowsBlueprint test-component-render
describe('a name that was never read', () => {
  afterEach(() => {
    cleanup();
    onlineManager.setOnline(true);
  });

  it('is never replaced by the id of the song in the results of a vote', () => {
    renderOffline(<SetlistVotePage />, (queryClient) => {
      keepVoteBoard(queryClient);
      queryClient.setQueryData<object>(votingKeys.board(ROW_ID), (board) => ({
        ...board,
        tallies: [{ songId: OTHER_ID, points: 3, scores: [] }],
      }));
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Results' }));
    expect(document.body.textContent).not.toContain(OTHER_ID);
  });
});

// @FollowsBlueprint test-component-render
describe('a list the server refuses to read', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'refused' }, 400)));
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('never says that no vote is running', async () => {
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <FailureNotice />
        <MemoryRouter>
          <VotePage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByRole('button', { name: 'Refresh' })).toBeTruthy();
    expect(document.body.textContent).not.toContain('No vote is running');
  });
});
