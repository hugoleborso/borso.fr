// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { i18next } from '../../i18n/i18n.setup';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { seedBandList } from '../../lib/band/band-start.test-utils';
import { EMPTY_BAND_ANSWERS } from '../../lib/band/fake-band-server.test-utils';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { SetlistEditorPage } from './SetlistEditorPage';

const SETLIST_ID = 'aaaaaaaa-1111-4111-8111-111111111111';
const FOUND_ID = 'bbbbbbbb-2222-4222-8222-222222222222';
const ABSENT_ID = 'cccccccc-3333-4333-8333-333333333333';
const CHECKED_AT = '2026-12-26T10:00:00.000Z';
const PLAYLIST = { id: 'playlist-1', accountId: 'account-hugo', exportedAt: CHECKED_AT };
const NAMED_SETLIST = {
  id: SETLIST_ID,
  name: 'Concert',
  status: 'locked',
  songIds: [],
  sessionIds: [],
  sessionPlaces: [],
};
const SETLIST = { ...NAMED_SETLIST, spotifyPlaylist: null };
const CONNECTED = { status: 'connected', accountId: 'account-hugo', accountName: 'Hugo B.' };
const NOT_CONNECTED = { status: 'none', accountId: null, accountName: null };

function song(id: string, title: string) {
  return {
    id,
    title,
    artist: 'Volt',
    links: [],
    isrcs: ['FRZ039800212'],
    spotifyTrackId: null,
    spotifyCheckedAt: null,
    tonalityStart: null,
    tonalityEnd: null,
    durationSeconds: 300,
    defaultLineup: {},
    sourceTracks: [],
  };
}

const SONGS = [song(FOUND_ID, 'Last Call'), song(ABSENT_ID, 'Afterglow')];
const ENTRIES = SONGS.map(({ id }, position) => ({
  id: `0000000${String(position)}-4444-4444-8444-444444444444`,
  setlistId: SETLIST_ID,
  songId: id,
  position,
  energy: null,
  keyOverride: null,
  capo: null,
  notes: '',
  lineupOverride: null,
}));
const EXPORTED = {
  setlist: { ...SETLIST, spotifyPlaylist: PLAYLIST },
  songs: [
    { id: FOUND_ID, spotifyTrackId: 'track-1', spotifyCheckedAt: CHECKED_AT, sourceTracks: [] },
    { id: ABSENT_ID, spotifyTrackId: null, spotifyCheckedAt: CHECKED_AT, sourceTracks: [] },
  ],
};

const activeStubs: FetchStub[] = [];

interface PageCase {
  readonly setlist?: object;
  readonly connection?: object;
  readonly exportAnswer?: Promise<Response>;
}

function renderPage({
  setlist = SETLIST,
  connection = CONNECTED,
  exportAnswer = Promise.resolve(jsonResponse(EXPORTED)),
}: PageCase = {}): QueryClient {
  const reads: Readonly<Record<string, object>> = {
    ...EMPTY_BAND_ANSWERS,
    '/api/setlists': { setlists: [setlist] },
    '/api/setlists/entries': { entries: ENTRIES },
    '/api/songs': { songs: SONGS },
    '/api/spotify/connection': connection,
  };
  const stub = stubFetch(async (request) => {
    if (request.method === 'PUT') return await exportAnswer;
    const read = reads[new URL(request.url).pathname];
    return read === undefined ? jsonResponse({ error: 'gone' }, 404) : jsonResponse(read);
  });
  activeStubs.push(stub);
  const client = createIsolatedQueryClient();
  render(
    <BandProvider isSendingChanges client={client}>
      <FailureNotice />
      <MemoryRouter initialEntries={[`/setlists/${SETLIST_ID}`]}>
        <Routes>
          <Route path="/setlists/:setlistId" element={<SetlistEditorPage />} />
        </Routes>
      </MemoryRouter>
    </BandProvider>,
  );
  return client;
}

function setNetwork(isOnline: boolean): void {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isOnline);
  act(() => {
    globalThis.dispatchEvent(new Event(isOnline ? 'online' : 'offline'));
  });
}

function isGivenUp(element: HTMLElement): boolean {
  return element.classList.contains('max-sm:hidden');
}

function hasSpotifyLogo(element: HTMLElement): boolean {
  return element.querySelector('svg[fill="#1ed760"]') !== null;
}

async function openMenu(): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
}

async function tapMenuEntry(name: string): Promise<void> {
  await openMenu();
  const entry = await screen.findByRole('menuitem', { name });
  await waitFor(() => expect(entry.getAttribute('aria-disabled')).toBeNull());
  fireEvent.click(entry);
}

// @FollowsBlueprint test-component-render
describe('the export of a setlist to Spotify', () => {
  afterEach(() => {
    cleanup();
    for (const stub of activeStubs.splice(0)) stub.restore();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('creates the playlist, says so, links to it and lists the songs left out', async () => {
    renderPage();
    await screen.findByText('Last Call');
    expect(screen.queryByRole('link', { name: 'Spotify playlist' })).toBeNull();
    expect(screen.queryByRole('button', { name: /not on Spotify/u })).toBeNull();

    await tapMenuEntry('Create the playlist');
    const said = await screen.findByRole('status');
    expect(said.textContent).toBe('Playlist up to date!');
    expect(hasSpotifyLogo(said)).toBe(true);
    const link = screen.getByRole<HTMLAnchorElement>('link', { name: 'Spotify playlist' });
    expect(link.href).toBe('https://open.spotify.com/playlist/playlist-1');

    const leftOut = screen.getByRole('button', { name: '1 not on Spotify' });
    expect(hasSpotifyLogo(leftOut)).toBe(true);
    fireEvent.click(leftOut);
    const sheet = screen.getByRole('dialog', { name: 'Not on Spotify' });
    expect(hasSpotifyLogo(sheet)).toBe(true);
    expect(within(sheet).getByRole('listitem').textContent).toBe('Afterglow');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));

    await openMenu();
    expect(hasSpotifyLogo(screen.getByRole('menuitem', { name: 'Update the playlist' }))).toBe(
      true,
    );
  });

  it('counts the songs left out on the tab of the songs only', async () => {
    renderPage({ setlist: EXPORTED.setlist });
    await screen.findByRole('link', { name: 'Spotify playlist' });
    await tapMenuEntry('Update the playlist');
    expect(await screen.findByRole('button', { name: '1 not on Spotify' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Lineup' }));
    expect(screen.queryByRole('button', { name: '1 not on Spotify' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Songs' }));
    expect(screen.getByRole('button', { name: '1 not on Spotify' })).toBeTruthy();
  });

  it('cannot be tapped twice while Spotify is answering', async () => {
    const answer = deferred<Response>();
    renderPage({ exportAnswer: answer.promise });
    await tapMenuEntry('Create the playlist');
    await openMenu();
    const entry = screen.getByRole('menuitem', { name: 'Create the playlist' });
    expect(entry.getAttribute('aria-disabled')).toBe('true');
    expect(hasSpotifyLogo(entry)).toBe(true);
    answer.resolve(jsonResponse(EXPORTED));
    expect(await screen.findByText('Playlist up to date!')).toBeTruthy();
  });

  it('tells a refusal of Spotify once, on the page', async () => {
    const refusal = jsonResponse({ error: 'spotify-refused' }, 502);
    renderPage({ exportAnswer: Promise.resolve(refusal) });
    await tapMenuEntry('Create the playlist');
    const refused = await screen.findByText('Spotify refused the playlist. Try again.');
    expect(hasSpotifyLogo(refused)).toBe(true);
    expect(screen.queryByText('The change could not be saved. Try again.')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Spotify playlist' })).toBeNull();
  });

  it('points to the Band tab on a setlist when no account is connected', async () => {
    renderPage({ connection: NOT_CONNECTED });
    await openMenu();
    const entry = await screen.findByRole('menuitem', { name: 'Spotify playlist' });
    await within(entry).findByText('Band › Spotify');
    expect(entry.getAttribute('aria-disabled')).toBe('true');
    expect(hasSpotifyLogo(entry)).toBe(true);
  });

  it('opens a setlist the phone kept from before playlists existed', async () => {
    renderPage({ setlist: NAMED_SETLIST });
    await tapMenuEntry('Create the playlist');
    expect(await screen.findByText('Playlist up to date!')).toBeTruthy();
  });

  it('gives the place of the summary and of the songs left out to a notice for 5 seconds on a phone', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderPage();
    const summary = await screen.findByText(/^2\ssongs/u);
    expect(isGivenUp(summary)).toBe(false);
    await tapMenuEntry('Create the playlist');
    await screen.findByText('Playlist up to date!');
    const leftOut = screen.getByRole('button', { name: '1 not on Spotify' });
    act(() => {
      vi.advanceTimersByTime(4_000);
    });
    expect([summary, leftOut].map(isGivenUp)).toEqual([true, true]);
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(screen.queryByText('Playlist up to date!')).toBeNull();
    expect([summary, leftOut].map(isGivenUp)).toEqual([false, false]);
  });

  it('greys the update without the network, and still shows the playlist and the songs left out', async () => {
    renderPage();
    await tapMenuEntry('Create the playlist');
    await screen.findByText('Playlist up to date!');
    setNetwork(false);
    expect(screen.getByRole('link', { name: 'Spotify playlist' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '1 not on Spotify' })).toBeTruthy();
    await openMenu();
    const update = { name: (name: string) => name.endsWith('Update the playlist') };
    const entry = screen.getByRole('menuitem', update);
    expect(entry.getAttribute('aria-disabled')).toBe('true');
    const needsNetwork = i18next.t('common.needsNetwork');
    expect(within(entry).getByRole('img', { name: needsNetwork })).toBeTruthy();

    setNetwork(true);
    expect(screen.getByRole('menuitem', update).getAttribute('aria-disabled')).toBeNull();
    expect(within(screen.getByRole('menu')).queryByRole('img')).toBeNull();
  });

  it('says it needs the network when the export is cut on a phone that says it is online', async () => {
    const cut = Promise.reject<Response>(new TypeError('Failed to fetch'));
    cut.catch(() => undefined);
    renderPage({ exportAnswer: cut });
    await tapMenuEntry('Create the playlist');
    expect(await screen.findAllByText(i18next.t('common.needsNetwork'))).toHaveLength(1);
  });

  it('shows the playlist another member made on the page already open', async () => {
    const client = renderPage();
    await screen.findByText('Last Call');
    act(() => seedBandList(client, 'setlists', [{ ...SETLIST, spotifyPlaylist: PLAYLIST }]));
    expect(await screen.findByRole('link', { name: 'Spotify playlist' })).toBeTruthy();
  });
});
