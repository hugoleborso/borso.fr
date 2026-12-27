// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { SetlistVotePage } from './SetlistVotePage';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { seedBandList } from '../../lib/band/band-start.test-utils';
import { EMPTY_BAND_ANSWERS } from '../../lib/band/fake-band-server.test-utils';

const SETLIST_ID = 'aaaaaaaa-1111-4111-8111-111111111111';
const SONGS = ['Take Five', 'So What'].map((title, index) => ({
  id: `song-${String(index)}`,
  title,
  artist: 'Quartet',
  sourceTracks: [],
  deezerAlbumId: null,
  createdAt: '2026-10-01T00:00:00.000Z',
}));
const SETLIST = {
  id: SETLIST_ID,
  name: 'Concert',
  status: 'voting',
  songCount: 0,
  songIds: [],
  sessionIds: [],
  sessionPlaces: [],
  targetSongCount: 1,
};
const VOTE = {
  setlistId: SETLIST_ID,
  memberId: 'member-1',
  songId: 'song-0',
  points: 3,
  updatedAt: '2026-10-02T00:00:00.000Z',
};

function answerVoteApi(request: Request): Response {
  const { pathname } = new URL(request.url);
  if (pathname === '/api/setlists/votes') return jsonResponse({ votes: [VOTE] });
  if (pathname === '/api/setlists') return jsonResponse({ setlists: [SETLIST] });
  if (pathname === '/api/songs') return jsonResponse({ songs: SONGS });
  if (pathname === '/api/members') return jsonResponse({ members: [] });
  if (pathname === '/api/me') return jsonResponse({ memberId: 'member-1', firstName: 'Hugo' });
  return jsonResponse(EMPTY_BAND_ANSWERS[pathname] ?? {});
}

async function openVotePage(
  client = createIsolatedQueryClient(),
  isSendingChanges = false,
): Promise<HTMLElement> {
  render(
    <BandProvider client={client} isSendingChanges={isSendingChanges}>
      <MemoryRouter initialEntries={[`/setlists/${SETLIST_ID}/vote`]}>
        <Routes>
          <Route path="/setlists/:setlistId/vote" element={<SetlistVotePage />} />
        </Routes>
      </MemoryRouter>
    </BandProvider>,
  );
  await screen.findByRole('tab', { name: 'My vote' });
  await screen.findByText('Take Five');
  return screen.getByRole('banner');
}

function readKeptRows(): (string | null)[] {
  return screen.getAllByRole('listitem').map(({ textContent }) => textContent);
}

async function openClosingWithBothSongs() {
  const client = createIsolatedQueryClient();
  await openVotePage(client);
  fireEvent.click(screen.getByRole('button', { name: 'Close the vote' }));
  fireEvent.click(await screen.findByRole('tab', { name: 'Left out (1)' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add a song' }));
  fireEvent.click(screen.getByRole('tab', { name: 'Kept (2)' }));
  expect(readKeptRows()).toEqual(['1Take Five3', '2So What0']);
  return client;
}

function findWrite(stub: FetchStub | null): Request | undefined {
  return stub?.calls.find(({ method }) => method !== 'GET');
}

// @FollowsBlueprint test-component-render
describe('the setlist vote page', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stub = stubFetch((request) => Promise.resolve(answerVoteApi(request)));
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('pins the tabs, the points left and the mode over the list, without the target', async () => {
    const header = await openVotePage();
    expect(within(header).getAllByRole('tab')).toHaveLength(4);
    expect(within(header).getByText('Points left')).toBeTruthy();
    expect(screen.queryByLabelText('How many songs?')).toBeNull();
  });

  it('sets the number of songs above the ranking it cuts', async () => {
    const header = await openVotePage();
    fireEvent.click(screen.getByRole('tab', { name: 'Results' }));
    expect(within(header).getByLabelText('How many songs?')).toBeTruthy();
    expect(within(header).queryByText('Points left')).toBeNull();
  });

  it('applies the typed number over the one its author saw, then follows the setlist again', async () => {
    const client = createIsolatedQueryClient();
    await openVotePage(client, true);
    fireEvent.click(screen.getByRole('tab', { name: 'Results' }));
    const field = () => screen.getByLabelText('How many songs?');
    fireEvent.change(field(), { target: { value: '4' } });
    act(() => seedBandList(client, 'setlists', [{ ...SETLIST, targetSongCount: 7 }]));
    expect(field()).toHaveProperty('value', '4');
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(findWrite(stub)).toBeDefined());
    expect(await findWrite(stub)?.clone().json()).toEqual({
      targetSongCount: 4,
      seen: { targetSongCount: 1 },
    });
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        new URL(request.url).pathname === '/api/setlists'
          ? jsonResponse({ setlists: [{ ...SETLIST, targetSongCount: 9 }] })
          : answerVoteApi(request),
      ),
    );
    await act(async () => await client.invalidateQueries());
    await waitFor(() => expect(field()).toHaveProperty('value', '9'));
  });

  it('names the state it shows and the number just sent, when one is typed while the vote closes', async () => {
    stub?.restore();
    const answer = deferred<Response>();
    stub = stubFetch(async (request) => {
      if (request.method !== 'GET') return (await answer.promise).clone();
      const isVoteList = new URL(request.url).pathname === '/api/setlists/votes';
      return isVoteList ? jsonResponse({ votes: [] }) : answerVoteApi(request);
    });
    await openVotePage(createIsolatedQueryClient(), true);
    fireEvent.click(screen.getByRole('tab', { name: 'Results' }));
    const typeTarget = (value: string): void => {
      fireEvent.input(screen.getByLabelText('How many songs?'), { target: { value } });
    };
    typeTarget('4');
    fireEvent.click(screen.getByRole('button', { name: 'Close the vote' }));
    const reopen = await screen.findByRole('button', { name: 'Open a vote' });
    typeTarget('5');
    fireEvent.click(reopen);
    answer.resolve(jsonResponse({}));
    const listSent = () => stub?.calls.filter(({ method }) => method !== 'GET') ?? [];
    await waitFor(() => expect(listSent()).toHaveLength(2));
    expect(await Promise.all(listSent().map((sent) => sent.clone().json()))).toEqual([
      { status: 'locked', targetSongCount: 4, seen: { status: 'voting', targetSongCount: 1 } },
      { status: 'voting', targetSongCount: 5, seen: { status: 'locked', targetSongCount: 4 } },
    ]);
  });

  it('shows the card alone in swipe mode', async () => {
    await openVotePage();
    fireEvent.click(screen.getByRole('tab', { name: 'Swipe' }));
    expect(screen.getByRole('group', { name: 'Song to score' })).toBeTruthy();
    expect(screen.queryByRole('listitem')).toBeNull();
  });

  it('closes on the two lists of the proposal, with no ranking under them', async () => {
    await openVotePage();
    fireEvent.click(screen.getByRole('button', { name: 'Close the vote' }));
    expect(await screen.findByRole('tab', { name: 'Kept (1)' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Left out (1)' })).toBeTruthy();
    expect(screen.getAllByRole('list')).toHaveLength(1);
  });

  it('offers no close before the phone has read the songs and the breaks of the setlist', async () => {
    const entry = { id: 'entry-0', setlistId: SETLIST_ID, songId: 'song-1', position: 0 };
    const settings = { energy: null, keyOverride: null, capo: null, notes: '' };
    const held = { ...entry, ...settings, lineupOverride: null };
    stub?.restore();
    stub = stubFetch((request) => {
      const isUnread = ['/api/setlists/entries', '/api/setlists/breaks'].includes(
        new URL(request.url).pathname,
      );
      const isWrite = request.method !== 'GET';
      if (isWrite) return Promise.resolve(jsonResponse({}));
      return Promise.resolve(isUnread ? jsonResponse({}, 500) : answerVoteApi(request));
    });
    const client = createIsolatedQueryClient();
    await openVotePage(client, true);
    fireEvent.click(screen.getByRole('button', { name: 'Close the vote' }));
    act(() => seedBandList(client, 'setlistEntries', [held]));
    expect(screen.queryByRole('button', { name: 'Make this the setlist' })).toBeNull();
    act(() => seedBandList(client, 'setlistBreaks', []));
    fireEvent.click(await screen.findByRole('button', { name: 'Make this the setlist' }));
    const listCloses = () => stub?.calls.filter(({ method }) => method === 'POST') ?? [];
    await waitFor(() => expect(listCloses()).toHaveLength(1));
    expect(await listCloses()[0]?.clone().json()).toMatchObject({
      songIds: ['song-0'],
      itemsSeen: [{ id: 'entry-0', songId: 'song-1', ...settings }],
    });
  });

  it('names the first change since a refused close and counts the others, until the member leaves', async () => {
    const entry = { id: 'entry-0', setlistId: SETLIST_ID, songId: 'song-1', position: 0 };
    const settings = { energy: null, keyOverride: null, capo: null, notes: '' };
    const held = { ...entry, ...settings, lineupOverride: null };
    const lists: Record<string, object> = { '/api/setlists/entries': { entries: [held] } };
    stub?.restore();
    stub = stubFetch((request) => {
      const list = lists[new URL(request.url).pathname];
      if (request.method === 'POST') {
        lists['/api/setlists/entries'] = { entries: [{ ...held, notes: 'Slow', capo: 2 }] };
        return Promise.resolve(jsonResponse({ error: 'change-conflict' }, 409));
      }
      return Promise.resolve(list === undefined ? answerVoteApi(request) : jsonResponse(list));
    });
    const client = createIsolatedQueryClient();
    await openVotePage(client, true);
    const openClosing = async () =>
      fireEvent.click(await screen.findByRole('button', { name: 'Close the vote' }));
    const readTold = () => screen.queryByText(/changed/)?.textContent;
    await openClosing();
    const submit = await screen.findByRole('button', { name: 'Make this the setlist' });
    expect(readTold()).toBeUndefined();
    fireEvent.click(submit);
    await screen.findByRole('button', { name: 'Close the vote' });
    act(() => seedBandList(client, 'setlistEntries', [{ ...held, notes: 'Slow', capo: 2 }]));
    await openClosing();
    await waitFor(() => expect(readTold()).toBe('Capo changed: So What, 1 other'));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await openClosing();
    await waitFor(() => expect(readTold()).toBe('Capo changed: So What, 1 other'));
  });

  it('starts the word Loading on the margin of the page', async () => {
    stub?.restore();
    stub = stubFetch(async () => await deferred<Response>().promise);
    const client = createIsolatedQueryClient();
    const opened = openVotePage(client);
    await act(async () => {
      seedBandList(client, 'setlists', [SETLIST]);
      seedBandList(client, 'setlistVotes', [VOTE]);
      seedBandList(client, 'songs', SONGS);
      seedBandList(client, 'members', []);
      seedBandList(client, 'me', [{ memberId: 'member-1', firstName: 'Hugo' }]);
    });
    await opened;
    fireEvent.click(screen.getByRole('button', { name: 'Close the vote' }));
    const loading = await screen.findByText('Loading…');
    expect(loading.closest('.px-4.sm\\:px-9')).not.toBeNull();
  });

  it('keeps the changes of the member closing the vote when a scored song is deleted', async () => {
    const client = await openClosingWithBothSongs();
    act(() => {
      seedBandList(client, 'songs', SONGS.slice(1));
      seedBandList(client, 'setlistVotes', []);
    });
    expect(await screen.findByRole('tab', { name: 'Kept (1)' })).toBeTruthy();
    expect(readKeptRows()).toEqual(['1So What0']);
  });

  it('keeps those changes when another member scores a song, and shows the new points', async () => {
    const client = await openClosingWithBothSongs();
    fireEvent.click(screen.getAllByRole('button', { name: 'Move down' })[0] ?? document.body);
    expect(readKeptRows()).toEqual(['1So What0', '2Take Five3']);
    const otherVote = { ...VOTE, memberId: 'member-2', songId: 'song-1', points: 5 };
    act(() => seedBandList(client, 'setlistVotes', [VOTE, otherVote]));
    await waitFor(() => expect(readKeptRows()).toEqual(['1So What5', '2Take Five3']));
  });

  it('follows the ranking until the member changes the proposal', async () => {
    const client = createIsolatedQueryClient();
    await openVotePage(client);
    fireEvent.click(screen.getByRole('button', { name: 'Close the vote' }));
    await screen.findByRole('tab', { name: 'Kept (1)' });
    const otherVote = { ...VOTE, memberId: 'member-2', songId: 'song-1', points: 5 };
    act(() => seedBandList(client, 'setlistVotes', [VOTE, otherVote]));
    await waitFor(() => expect(readKeptRows()).toEqual(['1So What5']));
  });
});
