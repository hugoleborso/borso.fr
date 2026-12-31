// @vitest-environment jsdom
import { FailureNotice } from '../../components/organisms/FailureNotice';
import type { JSX } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushTasks,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { SessionDetailPage } from './SessionDetailPage';
import { bandListKey } from '../../lib/band/band-lists.core';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { EMPTY_BAND_ANSWERS } from '../../lib/band/fake-band-server.test-utils';

const CONCERT = {
  id: 'aaaaaaaa-1111-4111-8111-111111111111',
  kind: 'concert',
  date: '2026-11-01T19:00:00.000Z',
  venue: 'Le Petit Bain',
  capacity: null,
  friendsCountPerMember: {},
  preparedConcertId: null,
};

const SESSION_SETLIST = {
  id: 'cccccccc-3333-4333-8333-333333333333',
  name: 'Main set',
  status: null,
  songCount: 0,
  sessionIds: [CONCERT.id],
};
const OTHER_SETLIST = {
  id: 'dddddddd-4444-4444-8444-444444444444',
  name: 'Encores',
  status: null,
  songCount: 2,
  sessionIds: new Array<string>(),
};

function placeInSessions<Setlist extends { readonly sessionIds: readonly string[] }>(
  setlist: Setlist,
) {
  const sessionPlaces = setlist.sessionIds.map((sessionId) => ({ sessionId, position: 0 }));
  return { songIds: [], targetSongCount: null, ...setlist, sessionPlaces };
}

const friendsCount: { current: number } = { current: 0 };
const sessionSetlists: { current: readonly (typeof SESSION_SETLIST)[] } = { current: [] };

const CONCERT_GEAR = [
  { status: 'have', memberId: 'ffffffff-6666-4666-8666-666666666666' },
  { status: 'asked_of_venue', memberId: null },
  { status: 'asked_of_venue', memberId: null, stageObject: 'stage-lights' },
  { status: 'to_find', memberId: null },
  { status: 'to_find', memberId: null },
].map((holding, position) => ({
  stageObject: null,
  ...holding,
  id: `0000000${String(position)}-7777-4777-8777-777777777777`,
  sessionId: CONCERT.id,
  label: `Item ${String(position)}`,
  position,
}));

const CONCERT_SONGS = [
  { id: 'song-lucky', title: 'Get Lucky' },
  { id: 'song-five', title: 'Take Five' },
].map((song) => ({
  ...song,
  artist: 'Artist',
  status: 'rehearsed',
  deezerAlbumId: null,
  sourceTracks: [],
  defaultLineup: {},
  charts: [],
}));
const CONCERT_TASK = {
  id: 'task-1',
  title: 'Book the van',
  notes: '',
  status: 'todo',
  assigneeId: null,
  songId: null,
  sessionId: CONCERT.id,
  dueDate: null,
};
const CONCERT_TAKES = CONCERT_SONGS.map((song, index) => ({
  id: `take-${song.id}`,
  songId: song.id,
  sessionId: CONCERT.id,
  memberId: 'member-1',
  authorName: 'Hugo',
  objectKey: `take/${song.id}/take.webm`,
  contentType: 'audio/webm',
  durationSeconds: 60 + index,
  recordedAt: '2026-11-01T20:00:00.000Z',
  createdAt: '2026-11-01T20:00:00.000Z',
  commentCount: 0,
}));

function answerSessionApi(request: Request): Response {
  const { pathname } = new URL(request.url);
  const concert = {
    ...CONCERT,
    friendsCountPerMember: { 'ffffffff-6666-4666-8666-666666666666': friendsCount.current },
  };
  if (pathname === '/api/sessions') return jsonResponse({ sessions: [concert] });
  if (pathname === '/api/members') return jsonResponse({ members: [] });
  if (pathname === '/api/setlists') {
    const others = [OTHER_SETLIST].filter(
      ({ id }) => !sessionSetlists.current.some((setlist) => setlist.id === id),
    );
    return jsonResponse({ setlists: [...sessionSetlists.current, ...others].map(placeInSessions) });
  }
  if (pathname === '/api/tasks') return jsonResponse({ tasks: [CONCERT_TASK] });
  if (pathname === '/api/songs') return jsonResponse({ songs: CONCERT_SONGS });
  if (pathname === '/api/takes') return jsonResponse({ takes: CONCERT_TAKES });
  if (pathname.endsWith('/comments')) return jsonResponse({ comments: [] });
  if (pathname === '/api/gear-items') return jsonResponse({ items: CONCERT_GEAR });
  const empty = EMPTY_BAND_ANSWERS[pathname];
  return empty === undefined ? new Response(null, { status: 404 }) : jsonResponse(empty);
}

function renderSessionPage(search = ''): QueryClient {
  const queryClient = createIsolatedQueryClient();
  render(
    <BandProvider isSendingChanges client={queryClient}>
      <FailureNotice />
      <MemoryRouter initialEntries={[`/sessions/${CONCERT.id}${search}`]}>
        <Routes>
          <Route path="/sessions/:sessionId" element={<SessionDetailPage />} />
        </Routes>
      </MemoryRouter>
    </BandProvider>,
  );
  return queryClient;
}

function readCheckboxLabel(checkbox: HTMLElement): string {
  if (!(checkbox instanceof HTMLInputElement)) return checkbox.textContent;
  return checkbox.labels?.[0]?.textContent ?? '';
}

// @FollowsBlueprint test-component-render
describe('the concert page', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    sessionSetlists.current = [];
    friendsCount.current = 0;
    stub = stubFetch((request) => Promise.resolve(answerSessionApi(request)));
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('reaches the audience vote through one link and carries no vote block itself', async () => {
    renderSessionPage();
    const audienceLink = await screen.findByRole('link', { name: 'Audience vote' });
    expect(audienceLink.getAttribute('href')).toBe(`/sessions/${CONCERT.id}/audience`);
    expect(screen.queryByRole('button', { name: /thirty-second round/ })).toBeNull();
    expect(screen.queryByText(/vote\//)).toBeNull();
  });

  it('offers Add a setlist as the primary action, and attaching one, when the session has none', async () => {
    renderSessionPage();
    expect(await screen.findByText(/No setlist on this session yet/)).toBeTruthy();
    const addSetlist = await screen.findByRole('button', { name: 'Add a setlist' });
    expect(addSetlist.dataset.variant).toBe('primary');
    fireEvent.click(screen.getByRole('button', { name: 'Attach an existing setlist' }));
    const chooser = await screen.findByRole('dialog', { name: 'Attach a setlist' });
    expect(await within(chooser).findByText('Encores')).toBeTruthy();
  });

  it('keeps the page and the sheet open over it while a failed read tries again', async () => {
    const answers = [new Response(null, { status: 400 })];
    stub?.restore();
    stub = stubFetch(async (request) => {
      if (new URL(request.url).pathname !== '/api/members') return answerSessionApi(request);
      return answers.shift() ?? (await new Promise<Response>(() => undefined));
    });
    const queryClient = renderSessionPage();
    await screen.findByText('The latest data could not be loaded. Check the connection.');
    fireEvent.click(await screen.findByRole('button', { name: 'Attach an existing setlist' }));
    await screen.findByRole('dialog', { name: 'Attach a setlist' });

    void queryClient.refetchQueries({ queryKey: bandListKey('members') });
    await waitFor(() =>
      expect(queryClient.getQueryState(bandListKey('members'))?.fetchStatus).toBe('fetching'),
    );
    await flushTasks();

    expect(screen.queryByText('Loading…')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Attach a setlist' })).toBeTruthy();
    expect(
      screen.getAllByText('The latest data could not be loaded. Check the connection.'),
    ).toHaveLength(1);
  });

  it('keeps a visible secondary Add a setlist once the session has one', async () => {
    sessionSetlists.current = [SESSION_SETLIST];
    renderSessionPage();
    const addSetlist = await screen.findByRole('button', { name: 'Add a setlist' });
    expect(addSetlist.dataset.variant).toBe('secondary');
    fireEvent.click(addSetlist);
    const chooser = await screen.findByRole('dialog', { name: 'Add a setlist' });
    expect(within(chooser).getByText('New setlist for this session')).toBeTruthy();
    const setlists = (await within(chooser).findByText('Encores')).closest('ul');
    expect(setlists?.closest('[data-sheet-body]')).not.toBeNull();
    expect(
      within(chooser).getByText('New setlist for this session').closest('[data-sheet-body]'),
    ).toBeNull();
    expect(within(chooser).queryByText('Main set')).toBeNull();
  });

  it('shows one part of the session at a time, chosen from tabs in its fixed header', async () => {
    renderSessionPage();
    const header = (
      await screen.findByRole('heading', { level: 1, name: 'Le Petit Bain' })
    ).closest('header');
    if (header === null) throw new Error('no page header');
    expect(header.classList.contains('pinned')).toBe(true);
    expect(within(header).getByRole('link', { name: 'Sessions' }).getAttribute('href')).toBe(
      '/sessions',
    );
    const tabs = within(header).getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      'Setlist',
      'Tasks',
      'Takes',
      'Details',
      'Public',
      'Signed up',
    ]);
    expect(screen.queryByRole('button', { name: 'Add a task' })).toBeNull();

    fireEvent.click(within(header).getByRole('tab', { name: 'Tasks' }));
    expect(await within(header).findByRole('button', { name: 'Add a task' })).toBeTruthy();
    expect(screen.queryByText(/No setlist on this session yet/)).toBeNull();
  });

  it('opens the sign-ups of a concert in their own tab, from a link to it, apart from the public page', async () => {
    renderSessionPage('?view=registrations');
    expect(await screen.findByRole('button', { name: 'Draw 3 winners' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Public' }));
    expect(await screen.findByRole('button', { name: 'Visitor QR code' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Draw 3 winners' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Details' }));
    expect(await screen.findByRole('link', { name: /^Gear/ })).toBeTruthy();
  });

  it('draws its setlists as the rows of one list', async () => {
    sessionSetlists.current = [SESSION_SETLIST, { ...OTHER_SETLIST, sessionIds: [CONCERT.id] }];
    renderSessionPage();
    const list = await screen.findByRole('list', { name: 'Setlist' });
    expect(await within(list).findByText('Main set')).toBeTruthy();
    expect(within(list).getByText('Encores')).toBeTruthy();
    expect(list.classList.contains('overflow-y-auto')).toBe(true);
    expect(list.closest('[data-fits-screen]')).not.toBeNull();
  });

  it('names its task list by what the removed heading said', async () => {
    renderSessionPage('?view=tasks');
    const list = await screen.findByRole('list', { name: 'Who does what' });
    expect(within(list).getByText('Book the van')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Who does what' })).toBeNull();
  });

  it('draws its takes as one named list, each item a song with its takes', async () => {
    renderSessionPage('?view=takes');
    const list = await screen.findByRole('list', { name: 'Takes recorded at this session' });
    await within(list).findByText('Get Lucky');
    const songItems = [...list.children];
    expect(songItems).toHaveLength(2);
    for (const [index, song] of CONCERT_SONGS.entries()) {
      const songRow = songItems.find((candidate) => candidate.textContent.includes(song.title));
      expect(songRow?.textContent).toContain(`1:0${String(index)}`);
      expect(songRow?.textContent).not.toMatch(/2026|Le Petit Bain/);
    }
    expect(screen.queryByRole('heading', { name: 'Takes recorded at this session' })).toBeNull();
  });

  it('opens a tapped take in its sheet, over the list, and closes it', async () => {
    renderSessionPage('?view=takes');
    await screen.findByText('Take Five');
    fireEvent.click(screen.getByRole('button', { name: /1:01/ }));
    const sheet = screen.getByRole('dialog', { name: 'Take' });
    expect(within(sheet).getByRole('heading', { name: 'Take Five' })).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('fits the public page tab in the screen, and leaves the takes to scroll', async () => {
    renderSessionPage('?view=public');
    await screen.findByRole('radio', { name: 'Poster' });
    expect(document.querySelector('[data-fits-screen]')).not.toBeNull();
    cleanup();
    renderSessionPage('?view=takes');
    await screen.findByRole('heading', { level: 1 });
    expect(document.querySelector('[data-fits-screen]')).toBeNull();
  });

  it.each([
    [1, '1 friend expected'],
    [141, '141 friends expected'],
  ])('says %i friends are expected, in words that name them', async (count, fact) => {
    friendsCount.current = count;
    renderSessionPage();
    expect(await screen.findByText(new RegExp(`· ${fact}$`, 'u'))).toBeTruthy();
  });

  it('names the venue in its title only, not again on the details', async () => {
    renderSessionPage('?view=details');
    expect(await screen.findByRole('link', { name: /^Gear/ })).toBeTruthy();
    expect(screen.getAllByText('Le Petit Bain')).toHaveLength(1);
  });

  it('gives the session its start time on the band clock in Paris, under its title', async () => {
    renderSessionPage();
    expect(await screen.findByText(/^Sun, Nov 1, 2026 · 20:00/)).toBeTruthy();
  });

  it('sums the gear up on the details and opens the gear page from it', async () => {
    renderSessionPage();
    fireEvent.click(await screen.findByRole('tab', { name: 'Details' }));
    const card = await screen.findByRole('link', { name: /^Gear/ });
    expect(await within(card).findByText('1 we have')).toBeTruthy();
    expect(within(card).getAllByText(/2 to find/)).toHaveLength(2);
    expect(card.getAttribute('href')).toBe(`/sessions/${CONCERT.id}/gear`);
    expect(within(card).getByText('1 venue')).toBeTruthy();
    expect(screen.queryByLabelText('Gear')).toBeNull();
  });

  it('opens the details when Edit is tapped', async () => {
    renderSessionPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    expect(await screen.findByLabelText('Venue')).toBeTruthy();
    expect(screen.queryByRole('tab')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('tab', { name: 'Details' }).getAttribute('aria-selected')).toBe('true');
  });

  it('says refused concert details in a sentence', async () => {
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        request.method === 'GET'
          ? answerSessionApi(request)
          : jsonResponse({ error: 'refused' }, 400),
      ),
    );
    renderSessionPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    fireEvent.change(await screen.findByLabelText('Venue'), { target: { value: 'Glazart' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'The server refused a change.',
    );
  });
});

const PRACTICE = {
  id: 'eeeeeeee-5555-4555-8555-555555555555',
  kind: 'practice',
  date: '2099-01-10T18:00:00.000Z',
  venue: null,
  capacity: null,
  friendsCountPerMember: null,
  preparedConcertId: null,
};
const OLD_CONCERT = {
  ...CONCERT,
  id: 'ffffffff-6666-4666-8666-666666666666',
  date: '2025-01-01T20:00:00.000Z',
};
const RECENT_CONCERT = {
  ...CONCERT,
  id: '99999999-7777-4777-8777-777777777777',
  date: '2026-06-01T20:00:00.000Z',
  venue: 'La Cigale',
};
const PRACTICE_SONGS = ['s1', 's2', 's3'].map((id) => ({
  id,
  title: `Song ${id}`,
  artist: 'Artist',
  status: 'rehearsed',
  deezerAlbumId: null,
  sourceTracks: [],
  defaultLineup: {},
  charts: [],
}));
const CONCERT_SETLISTS = [
  {
    id: 'set-old',
    name: 'Old',
    status: 'locked',
    songCount: 2,
    songIds: ['s1', 's2'],
    sessionIds: [OLD_CONCERT.id],
  },
  {
    id: 'set-recent',
    name: 'Recent',
    status: 'locked',
    songCount: 2,
    songIds: ['s2', 's3'],
    sessionIds: [RECENT_CONCERT.id],
  },
  {
    id: 'set-encores',
    name: 'Encores',
    status: 'locked',
    songCount: 1,
    songIds: ['s1'],
    sessionIds: [],
  },
];
const OWN_PRACTICE_SETLIST = {
  id: '23456789-9999-4999-8999-999999999999',
  name: 'Practice',
  status: null,
  songCount: 2,
  songIds: ['s1', 's2'],
  sessionIds: [PRACTICE.id],
};
const SHARED_CONCERT_SETLIST = {
  id: '34567890-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  name: 'Recent',
  status: 'locked',
  songCount: 2,
  songIds: ['s2', 's3'],
  sessionIds: [RECENT_CONCERT.id, PRACTICE.id],
};

function entryOf(setlistId: string, songId: string, position: number) {
  return { id: `${setlistId}-${songId}`, setlistId, songId, position, energy: null };
}

const PRACTICE_ENTRIES = [
  entryOf(OWN_PRACTICE_SETLIST.id, 's1', 0),
  entryOf(OWN_PRACTICE_SETLIST.id, 's2', 1),
  entryOf(SHARED_CONCERT_SETLIST.id, 's2', 1),
  entryOf(SHARED_CONCERT_SETLIST.id, 's3', 0),
  ...CONCERT_SETLISTS.flatMap(({ id, songIds }) =>
    songIds.map((songId, position) => entryOf(id, songId, position)),
  ),
];
const PRACTICE_ANSWERS: Readonly<Record<string, object>> = {
  ...EMPTY_BAND_ANSWERS,
  '/api/members': { members: [] },
  '/api/songs': { songs: PRACTICE_SONGS },
  '/api/setlists/entries': { entries: PRACTICE_ENTRIES },
};
const practiceSetlists: { current: readonly { sessionIds: string[] }[] } = { current: [] };
const preparedConcertId: { current: string | null } = { current: null };

interface RecordedWrite {
  readonly method: string;
  readonly pathname: string;
  readonly body: unknown;
}

const createdSetlistSchema = z.object({ id: z.string() });

function readChosenSetlistId(body: unknown): string {
  return createdSetlistSchema.parse(body).id;
}

function answerPracticeApi(writes: RecordedWrite[]) {
  return async (request: Request): Promise<Response> => {
    const { pathname } = new URL(request.url);
    if (request.method !== 'GET') {
      const body: unknown = request.method === 'DELETE' ? null : await request.json();
      writes.push({ method: request.method, pathname, body });
      if (pathname === '/api/setlists') {
        return jsonResponse({ setlist: { id: readChosenSetlistId(body), name: 'Practice' } }, 201);
      }
      return jsonResponse({ entries: [] }, 201);
    }
    const isListOfTheBand = pathname in PRACTICE_ANSWERS;
    if (writes.length > 0 && isListOfTheBand) return await new Promise<never>(() => undefined);
    if (pathname === '/api/sessions') {
      const practice = { ...PRACTICE, preparedConcertId: preparedConcertId.current };
      return jsonResponse({ sessions: [practice, OLD_CONCERT, RECENT_CONCERT] });
    }
    if (pathname === '/api/setlists') {
      const setlists = [...practiceSetlists.current, ...CONCERT_SETLISTS].map(placeInSessions);
      return jsonResponse({ setlists });
    }
    const answer = PRACTICE_ANSWERS[pathname];
    return answer === undefined ? new Response(null, { status: 404 }) : jsonResponse(answer);
  };
}

function ShownAddress(): JSX.Element {
  const location = useLocation();
  return <p data-testid="address">{`${location.pathname}${location.search}`}</p>;
}

function renderPracticePage(search = ''): void {
  render(
    <BandProvider isSendingChanges client={createIsolatedQueryClient()}>
      <FailureNotice />
      <MemoryRouter initialEntries={[`/sessions/${PRACTICE.id}${search}`]}>
        <Routes>
          <Route path="/sessions/:sessionId" element={<SessionDetailPage />} />
          <Route path="/setlists/:setlistId/order" element={<ShownAddress />} />
        </Routes>
      </MemoryRouter>
    </BandProvider>,
  );
}

describe('the practice page', () => {
  let stub: FetchStub | null = null;
  let writes: RecordedWrite[] = [];

  beforeEach(() => {
    writes = [];
    stub = stubFetch(answerPracticeApi(writes));
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
    practiceSetlists.current = [];
    preparedConcertId.current = null;
  });

  it('names the concert it prepared once that concert is over', async () => {
    preparedConcertId.current = OLD_CONCERT.id;
    renderPracticePage('?view=details');
    await screen.findByRole('combobox', { name: 'Prepared concert' });
    expect(document.querySelector('[data-chosen-option]')?.textContent).toMatch(
      /2025.*Le Petit Bain$/,
    );
  });

  it('says so when the concert it prepared was deleted', async () => {
    preparedConcertId.current = 'deleted-concert';
    renderPracticePage('?view=details');
    await screen.findByRole('combobox', { name: 'Prepared concert' });
    expect(document.querySelector('[data-chosen-option]')?.textContent).toBe('session removed');
  });

  it('opens the Order screen of its own setlist, writing nothing, and comes back to the practice', async () => {
    practiceSetlists.current = [OWN_PRACTICE_SETLIST];
    renderPracticePage();
    fireEvent.click(await screen.findByRole('button', { name: 'Order songs' }));
    expect((await screen.findByTestId('address')).textContent).toBe(
      `/setlists/${OWN_PRACTICE_SETLIST.id}/order?back=%2Fsessions%2F${PRACTICE.id}`,
    );
    expect(writes).toEqual([]);
  });

  it('copies the songs of a concert setlist into its own before ordering, keeping the concert setlist untouched', async () => {
    practiceSetlists.current = [SHARED_CONCERT_SETLIST];
    renderPracticePage();
    fireEvent.click(await screen.findByRole('button', { name: 'Order songs' }));
    const address = (await screen.findByTestId('address')).textContent;
    await waitFor(() => expect(writes).toHaveLength(3));
    const newSetlistId = readChosenSetlistId(writes[0]?.body);
    expect(address).toBe(`/setlists/${newSetlistId}/order?back=%2Fsessions%2F${PRACTICE.id}`);
    expect(writes).toEqual([
      expect.objectContaining({ method: 'POST', pathname: '/api/setlists' }),
      {
        method: 'POST',
        pathname: `/api/setlists/${newSetlistId}/entries/batch`,
        body: { songIds: ['s3', 's2'], entryIds: [expect.any(String), expect.any(String)] },
      },
      {
        method: 'DELETE',
        pathname: `/api/setlists/${SHARED_CONCERT_SETLIST.id}/sessions/${PRACTICE.id}`,
        body: null,
      },
    ]);
  });

  it('offers no Order songs while the practice holds fewer than two songs', async () => {
    renderPracticePage();
    await screen.findByRole('button', { name: 'Choose songs' });
    expect(screen.queryByRole('button', { name: 'Order songs' })).toBeNull();
  });

  it('shows its songs instead of a setlist, with Choose songs as the primary action', async () => {
    renderPracticePage();
    expect(await screen.findByText('No songs chosen for this practice yet.')).toBeTruthy();
    const tabs = screen.getAllByRole('tab', { name: /Songs|Tasks|Takes|Details/ });
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Songs', 'Tasks', 'Takes', 'Details']);
    const choose = await screen.findByRole('button', { name: 'Choose songs' });
    expect(choose.dataset.variant).toBe('primary');
    expect(screen.queryByRole('link', { name: 'Open the setlist' })).toBeNull();
  });

  it('shows no gear, since only a concert holds a gear list', async () => {
    renderPracticePage();
    fireEvent.click(await screen.findByRole('tab', { name: 'Details' }));
    await screen.findByText('Prepared concert');
    expect(screen.queryByRole('link', { name: /^Gear/ })).toBeNull();
  });

  it('pools the songs of the picked concerts and saves the ticked ones as its songs', async () => {
    renderPracticePage();
    fireEvent.click(await screen.findByRole('button', { name: 'Choose songs' }));
    const concerts = screen.getByRole('dialog', { name: 'Concerts and setlists to prepare' });
    const rows = await within(concerts).findAllByRole('checkbox');
    expect(rows.map((row) => row.closest('label')?.textContent)).toEqual([
      expect.stringContaining('La Cigale'),
      expect.stringContaining('Le Petit Bain'),
    ]);
    fireEvent.change(within(concerts).getByRole('searchbox'), { target: { value: 'cigale' } });
    fireEvent.click(within(concerts).getByRole('checkbox', { name: /La Cigale/ }));
    fireEvent.click(within(concerts).getByRole('button', { name: 'Next' }));

    const songs = screen.getByRole('dialog', { name: 'Songs to work on' });
    const songRows = within(songs).getAllByRole('checkbox');
    expect(songRows.map((row) => row.closest('label')?.textContent)).toEqual([
      expect.stringContaining('Song s2'),
      expect.stringContaining('Song s3'),
    ]);
    fireEvent.click(within(songs).getByRole('checkbox', { name: /Song s3/ }));
    fireEvent.click(within(songs).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(writes).toHaveLength(2));
    expect(writes[0]).toMatchObject({
      method: 'POST',
      pathname: '/api/setlists',
      body: { sessionId: PRACTICE.id },
    });
    expect(writes[1]).toEqual({
      method: 'POST',
      pathname: `/api/setlists/${readChosenSetlistId(writes[0]?.body)}/entries/batch`,
      body: { songIds: ['s3'], entryIds: [expect.any(String)] },
    });
  });

  it('pools a picked concert and a setlist no concert carries, picked on two tabs', async () => {
    renderPracticePage();
    fireEvent.click(await screen.findByRole('button', { name: 'Choose songs' }));
    const sources = screen.getByRole('dialog', { name: 'Concerts and setlists to prepare' });
    fireEvent.click(await within(sources).findByRole('checkbox', { name: /La Cigale/ }));
    fireEvent.click(within(sources).getByRole('tab', { name: /Setlists/ }));
    expect(within(sources).getByRole('tab', { name: /Concerts \(1\)/ })).toBeTruthy();
    await waitFor(() =>
      expect(within(sources).getAllByRole('checkbox').map(readCheckboxLabel)).toEqual([
        expect.stringContaining('Encores'),
        expect.stringContaining('Recent'),
        expect.stringContaining('Old'),
      ]),
    );
    fireEvent.change(within(sources).getByRole('searchbox'), { target: { value: 'encores' } });
    fireEvent.click(within(sources).getByRole('checkbox', { name: /Encores/ }));
    fireEvent.click(within(sources).getByRole('button', { name: 'Next' }));

    const songs = screen.getByRole('dialog', { name: 'Songs to work on' });
    const songRows = within(songs).getAllByRole('checkbox');
    expect(songRows.map(readCheckboxLabel)).toEqual([
      expect.stringContaining('Song s2'),
      expect.stringContaining('Song s3'),
      expect.stringContaining('Song s1'),
    ]);
  });
});
