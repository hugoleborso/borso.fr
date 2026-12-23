// @vitest-environment jsdom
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
  stubFetch,
} from './lib/queries/queries.test-utils';
import { sessionKeys } from './lib/queries/sessions.queries';
import { setlistKeys } from './lib/queries/setlists.queries';
import { songKeys } from './lib/queries/songs.queries';
import { CompositionsPage } from './routes/compos/CompositionsPage';
import { HomePage } from './routes/home/HomePage';
import { ImprovementsPage } from './routes/improvements/ImprovementsPage';
import { InspirationsPage } from './routes/inspirations/InspirationsPage';
import { MembersPage } from './routes/members/MembersPage';
import { PracticeModePage } from './routes/sessions/PracticeModePage';
import { SessionDetailPage } from './routes/sessions/SessionDetailPage';
import { SetlistEditorPage } from './routes/setlists/SetlistEditorPage';
import { SetlistScenePage } from './routes/setlists/SetlistScenePage';
import { SetlistsPage } from './routes/setlists/SetlistsPage';
import { AssistantConnections } from './components/organisms/AssistantConnections';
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
import { TakePlayer } from './components/organisms/TakePlayer';

const READ_FAILED = 'The latest data could not be loaded. Check the connection.';
const ROW_ID = '11111111-1111-4111-8111-111111111111';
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

function renderOffline(
  screenElement: JSX.Element,
  keep: (queryClient: QueryClient) => void = ignore,
): void {
  const queryClient = createIsolatedQueryClient();
  keep(queryClient);
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/${ROW_ID}?view=songs`]}>
        <Routes>
          <Route
            path={isSetlistScreen(screenElement) ? '/:setlistId' : '/:sessionId'}
            element={screenElement}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function isSetlistScreen({ type }: JSX.Element): boolean {
  return type === SetlistEditorPage || type === SetlistScenePage;
}

const PRACTICE_SONGS_SHEET = (
  <PracticeSongsSheet
    practice={PRACTICE}
    setlistName="Practice"
    sessions={[]}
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
    ['tasks of a session', <SessionTasks sessionId={ROW_ID} />, 'No task for this session yet.'],
    [
      'takes of a song',
      <SongTakes songId="song-1" songTitle="Naima" selectedTakeId={null} onSelectTake={ignore} />,
      'No take of this song yet.',
    ],
    ['comments of a take', <TakePlayer take={TAKE} onClose={ignore} />, 'No comment yet.'],
    [
      'sign-ups of a concert',
      <ConcertRegistrationsCard sessionId={ROW_ID} />,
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
    ['assistants', <AssistantConnections />, 'No assistant connected yet.'],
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
    [
      'inspirations to place on a sketch',
      <InspirationPickerSheet
        inspirations={[]}
        outcome="unread"
        onPick={ignore}
        onCreate={ignore}
        onClose={ignore}
      />,
      'The library is empty.',
    ],
    ['concerts of the practice song picker', PRACTICE_SONGS_SHEET, 'No concert matches.'],
  ])('says so for the %s, never that there is nothing', (_case, element, emptySentence) => {
    renderOffline(element);
    expect(screen.getAllByText(READ_FAILED).length).toBeGreaterThan(0);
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
  ])('says so for the %s, on a record it holds', (_case, element, keep, emptySentence) => {
    renderOffline(element, keep);
    expect(screen.getAllByText(READ_FAILED).length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toContain(emptySentence);
  });

  it('says so for the mastery of the members on their page', () => {
    renderOffline(<MembersPage />);
    fireEvent.click(screen.getByRole('tab', { name: 'Mastery' }));
    expect(screen.getByText(READ_FAILED)).toBeTruthy();
  });

  it('offers no song of a practice to save while the picked setlists are unread', () => {
    renderOffline(PRACTICE_SONGS_SHEET);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText(READ_FAILED)).toBeTruthy();
    expect(document.body.textContent).not.toContain('No song in the picked concerts and setlists.');
    expect(screen.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', true);
  });
});
