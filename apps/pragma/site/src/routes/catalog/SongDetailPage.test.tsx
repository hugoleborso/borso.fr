// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  flushTasks,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { recordProductEvent } from '../../observability/product-event.adapter';
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { songKeys } from '../../lib/queries/songs.queries';
import { SongEditPage } from './SongEditPage';
import { SongDetailPage } from './SongDetailPage';
import { BandProvider } from '../../lib/band/band-provider.test-utils';

vi.mock('../../observability/product-event.adapter', () => ({
  recordProductEvent: vi.fn(),
}));

const SONG = {
  id: 'song-1',
  title: 'Get Lucky',
  artist: 'Daft Punk',
  status: 'rehearsed',
  origin: 'cover',
  album: null,
  durationSeconds: null,
  deezerAlbumId: null,
  deezerTrackId: '67238735',
  spotifyTrackId: null,
  tonalityStart: 'F#m',
  tonalityEnd: null,
  baseEnergy: null,
  tags: [],
  isrcs: [],
  charts: [
    { kind: 'chordpro', text: '[F#m]Like the legend', instrumentIds: [], label: null },
    { kind: 'chordpro', text: '[A]Groove line', instrumentIds: ['bass'], label: 'Groove' },
  ],
  links: [{ url: 'https://www.youtube.com/watch?v=5NV6Rdv1a3I', provider: 'youtube', comment: '' }],
  sourceTracks: [],
  defaultLineup: { 'member-1': ['bass'] },
  structureNotes: '',
  gimmickNotes: '',
  notes: 'Count in four.',
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
};
const SETLISTS = [
  {
    id: 'setlist-1',
    name: 'Concert',
    status: 'locked',
    songCount: 1,
    songIds: ['song-1'],
    sessionIds: [],
  },
  {
    id: 'setlist-2',
    name: 'Practice',
    status: 'locked',
    songCount: 1,
    songIds: ['song-2'],
    sessionIds: [],
  },
];
const SETLIST_ENTRIES = [
  { id: 'entry-1', setlistId: 'setlist-1', songId: 'song-1', position: 0 },
  { id: 'entry-2', setlistId: 'setlist-2', songId: 'song-2', position: 0 },
];
const OVERVIEW = {
  today: '2026-10-28',
  queue: [],
  readiness: null,
};

const LINKING_COMPOSITION = {
  id: 'composition-1',
  title: 'Get Lucky',
  songId: SONG.id,
  createdAt: '2026-10-01T00:00:00.000Z',
};
const OTHER_COMPOSITION = {
  id: 'composition-2',
  title: 'Composition 2',
  songId: null,
  createdAt: '2026-10-02T00:00:00.000Z',
};

const TAKE = {
  id: 'take-1',
  songId: SONG.id,
  sessionId: 'session-1',
  memberId: 'member-1',
  authorName: 'Hugo',
  objectKey: 'take/song-1/take-1.webm',
  contentType: 'audio/webm',
  durationSeconds: 200,
  recordedAt: '2026-10-24T18:00:00.000Z',
  createdAt: '2026-10-24T18:00:00.000Z',
  commentCount: 0,
};

const TAKE_SESSION = {
  id: TAKE.sessionId,
  kind: 'concert',
  date: TAKE.recordedAt,
  venue: 'Le Petit Bain',
  capacity: null,
  friendsCountPerMember: {},
  preparedConcertId: null,
};

const PREVIEW_URL = 'https://cdnt-preview.dzcdn.net/api/1/1/c/8/a/0/c8a6.mp3?hdnea=exp=1';

function answerSongApi(
  request: Request,
  compositions: readonly unknown[] = [OTHER_COMPOSITION],
): Response {
  const { pathname } = new URL(request.url);
  if (pathname === '/api/compositions') return jsonResponse({ compositions });
  if (pathname === '/api/songs') return jsonResponse({ songs: [SONG] });
  if (pathname === `/api/songs/${SONG.id}/preview`)
    return jsonResponse({ previewUrl: PREVIEW_URL });
  if (pathname === '/api/setlists') return jsonResponse({ setlists: SETLISTS });
  if (pathname === '/api/setlists/entries') return jsonResponse({ entries: SETLIST_ENTRIES });
  if (pathname === '/api/me') return jsonResponse({ memberId: 'member-1', firstName: 'Hugo' });
  if (pathname === '/api/studies/overview') return jsonResponse(OVERVIEW);
  if (pathname === '/api/members') {
    return jsonResponse({ members: [{ id: 'member-1', firstName: 'Hugo', color: '#d4806a' }] });
  }
  if (pathname === '/api/instruments') {
    return jsonResponse({ instruments: [{ id: 'bass', name: 'Bass', icon: 'bass', position: 1 }] });
  }
  if (pathname === '/api/mastery/defaults') return jsonResponse({ defaults: [] });
  if (pathname.startsWith('/api/mastery/')) return jsonResponse({ overrides: [], history: [] });
  if (pathname === '/api/takes') return jsonResponse({ takes: [TAKE] });
  if (pathname === '/api/takes/comments') return jsonResponse({ comments: [] });
  if (pathname === '/api/sessions') return jsonResponse({ sessions: [TAKE_SESSION] });
  return new Response(null, { status: 404 });
}

function renderSongPage(
  search = '',
  client = createIsolatedQueryClient(),
  editPage = <p>Song edit form</p>,
): void {
  render(
    <BandProvider isSendingChanges client={client}>
      <MemoryRouter initialEntries={[`/catalog/${SONG.id}${search}`]}>
        <FailureNotice />
        <Routes>
          <Route path="/catalog/:songId" element={<SongDetailPage />} />
          <Route path="/catalog/:songId/edit" element={editPage} />
        </Routes>
      </MemoryRouter>
    </BandProvider>,
  );
}

// @FollowsBlueprint test-component-render
describe('song page', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stub = stubFetch((request) => Promise.resolve(answerSongApi(request)));
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('offers one way into stage mode, from the Chords tab, and no button inside a link', async () => {
    renderSongPage('?tab=chords');
    await screen.findByRole('heading', { name: 'Get Lucky' });

    const stageLinks = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('href')?.endsWith('/scene'));
    expect(stageLinks.map((link) => link.textContent)).toEqual(['Full screen']);
    expect(document.querySelectorAll('a button')).toHaveLength(0);
  });

  it('counts two transpose taps that land before a render as two steps', async () => {
    renderSongPage('?tab=chords');
    const transpose = await screen.findByRole('group', { name: 'Transpose' });
    const transposeUp = within(transpose).getByRole('button', { name: 'Transpose up' });
    act(() => {
      transposeUp.click();
      transposeUp.click();
    });
    expect(within(screen.getByRole('group', { name: 'Transpose' })).getByText('+2')).toBeTruthy();
  });

  it('opens on the chart of the instrument the member holds, and keeps the transpose across pills', async () => {
    renderSongPage('?tab=chords');
    const bassPill = await screen.findByRole('tab', { name: 'Bass' });
    await waitFor(() => expect(bassPill.getAttribute('aria-selected')).toBe('true'));
    expect(document.body.textContent).toContain('Groove line');

    const transpose = screen.getByRole('group', { name: 'Transpose' });
    fireEvent.click(within(transpose).getByRole('button', { name: 'Transpose up' }));
    const chartSwitcher = screen.getByRole('tablist', { name: 'Charts of this song' });
    fireEvent.pointerDown(within(chartSwitcher).getByRole('tab', { name: 'Chords' }));
    fireEvent.click(within(chartSwitcher).getByRole('tab', { name: 'Chords' }));

    await waitFor(() => expect(document.body.textContent).toContain('Like the legend'));
    expect(within(screen.getByRole('group', { name: 'Transpose' })).getByText('+1')).toBeTruthy();
    expect(recordProductEvent).toHaveBeenCalledWith('chord_chart_switched', {
      surface: 'song',
      fromOpening: true,
    });
  });

  it('keeps the title in a fixed header with a back link, and Edit one tap away', async () => {
    renderSongPage();
    const title = await screen.findByRole('heading', { level: 1, name: 'Get Lucky' });
    const header = title.closest('header');
    if (header === null) throw new Error('no page header');
    expect(header.classList.contains('pinned')).toBe(true);
    expect(within(header).getByRole('link', { name: 'Songs' }).getAttribute('href')).toBe(
      '/catalog',
    );
    expect(within(header).queryByText('F#m')).toBeNull();
    expect(title.classList.contains('wrap-anywhere')).toBe(true);
    expect(title.className).not.toMatch(/line-clamp|truncate/);

    fireEvent.click(within(header).getByRole('link', { name: 'Edit' }));
    expect(await screen.findByText('Song edit form')).toBeTruthy();
  });

  it('plays the Deezer excerpt from the button over the cover', async () => {
    renderSongPage();
    const play = await screen.findByRole('button', { name: 'Play a 30-second excerpt' });
    const header = play.closest('header');
    expect(header).not.toBeNull();
    expect(document.querySelector('audio')?.getAttribute('src')).toBe(PREVIEW_URL);
    expect(
      stub?.calls.some((call) => new URL(call.url).pathname === `/api/songs/${SONG.id}/preview`),
    ).toBe(true);
  });

  it('shows one listen link per link the song has, Spotify always among them, and names its setlists', async () => {
    renderSongPage();
    const listen = await screen.findByRole('list', { name: 'Listen' });

    expect(
      within(listen)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Deezer', 'Spotify', 'YouTube']);
    expect(await screen.findByText('In Concert')).toBeTruthy();
  });

  it('lists the source tracks of a mashup on Info, and offers no search for its title', async () => {
    stub?.restore();
    const sourceTracks = ['Wati by Night', 'Ma direction'].map((title) => ({
      deezerTrackId: title,
      deezerAlbumId: null,
      title,
      artist: "Sexion D'Assaut",
      durationSeconds: 249,
      isrcs: [],
      spotifyTrackId: null,
      spotifyCheckedAt: null,
    }));
    const mashup = { ...SONG, deezerTrackId: null, links: [], sourceTracks, durationSeconds: 330 };
    stub = stubFetch((request) =>
      Promise.resolve(
        new URL(request.url).pathname === '/api/songs'
          ? jsonResponse({ songs: [mashup] })
          : answerSongApi(request),
      ),
    );
    renderSongPage();
    const block = await screen.findByRole('region', { name: 'Source tracks' });
    expect(within(block).getByText('5:30')).toBeTruthy();
    expect(within(block).getAllByRole('button')).toHaveLength(2);
    expect(screen.queryByRole('list', { name: 'Listen' })).toBeNull();
  });

  it('draws no source track block on a song that has none', async () => {
    renderSongPage();
    await screen.findByRole('heading', { name: 'Get Lucky' });
    expect(screen.queryByRole('region', { name: 'Source tracks' })).toBeNull();
  });

  it('offers no Practised toggle, because opening the app is what lights the flame', async () => {
    renderSongPage();
    await screen.findByRole('heading', { name: 'Get Lucky' });
    expect(screen.queryByRole('button', { name: 'Practised' })).toBeNull();
  });

  it('keeps the comments in their own tab, first lines on the page and whole in the viewer', async () => {
    renderSongPage('?tab=notes');
    expect(await screen.findByText('Count in four.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Read it all: Notes' }));

    const viewer = await screen.findByRole('dialog', { name: 'Notes' });
    expect(within(viewer).getByText('Count in four.').closest('[data-text-viewer]')).not.toBeNull();
  });

  it('opens the whole chart at the chosen transposition, and only there lets it slide', async () => {
    renderSongPage('?tab=chords');
    const transpose = await screen.findByRole('group', { name: 'Transpose' });
    fireEvent.click(within(transpose).getByRole('button', { name: 'Transpose up' }));
    expect(document.querySelector('[data-text-viewer]')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Read it all: Chord chart' }));

    const viewer = await screen.findByRole('dialog', { name: 'Chord chart' });
    expect(viewer.querySelector('[data-text-viewer]')).not.toBeNull();
    expect(viewer.querySelector('[data-chord="A#"]')).not.toBeNull();
  });

  it('shows one player in the Links tab and none on Info', async () => {
    renderSongPage();
    await screen.findByRole('heading', { name: 'Get Lucky' });
    expect(document.querySelector('iframe')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Links' }));
    expect(document.querySelectorAll('iframe')).toHaveLength(1);
  });

  it('pins the listen buttons and the tabs with the title', async () => {
    renderSongPage();
    const title = await screen.findByRole('heading', { name: 'Get Lucky' });
    const header = title.closest('header');
    if (header === null) throw new Error('no page header');
    expect(within(header).getByRole('list', { name: 'Listen' })).toBeTruthy();
    expect(within(header).getAllByRole('tab')).toHaveLength(5);
  });

  it('shows the lineup as chips with no mastery', async () => {
    renderSongPage();
    const lineup = await screen.findByRole('region', { name: 'Default lineup' });
    expect(within(lineup).getByRole('img', { name: 'Bass' })).toBeTruthy();
    expect(within(lineup).getByRole('img', { name: 'Hugo' })).toBeTruthy();
    expect(screen.queryByText('My part')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Comments' })).toBeNull();

    fireEvent.click(within(lineup).getByRole('button', { name: 'Edit' }));
    expect(await screen.findByRole('dialog', { name: 'Default lineup' })).toBeTruthy();
  });

  it('saves the base energy the member sets on the Info tab', async () => {
    renderSongPage();
    const meter = await screen.findByRole('slider', { name: 'Base energy' });
    expect(meter.getAttribute('aria-valuetext')).toBe('Not set, showing 5');

    fireEvent.keyDown(meter, { key: 'ArrowRight' });

    await waitFor(() => {
      expect(stub?.calls.some((request) => request.method === 'PUT')).toBe(true);
    });
    const songWrite = stub?.calls.find((request) => request.method === 'PUT');
    expect(new URL(songWrite?.url ?? '').pathname).toBe(`/api/songs/${SONG.id}`);
    expect(await songWrite?.json()).toEqual({ baseEnergy: 6, seen: { baseEnergy: null } });
  });

  it('links back to the sketch of the composition the song was catalogued from', async () => {
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(answerSongApi(request, [OTHER_COMPOSITION, LINKING_COMPOSITION])),
    );
    renderSongPage();

    const sketchLink = await screen.findByRole('link', { name: 'Open the sketch' });
    expect(sketchLink.getAttribute('href')).toBe(`/compos/${LINKING_COMPOSITION.id}/sketch`);
    expect(within(sketchLink).getByText('Open the sketch').className).toContain('max-sm:sr-only');
    await waitFor(() => expect(sketchLink.parentElement?.querySelector('p')).not.toBeNull());
  });

  it('offers no sketch link when no composition links the song', async () => {
    renderSongPage();
    await screen.findByRole('heading', { name: 'Get Lucky' });
    await waitFor(() =>
      expect(stub?.calls.some((call) => call.url.endsWith('/api/compositions'))).toBe(true),
    );

    expect(screen.queryByRole('link', { name: 'Open the sketch' })).toBeNull();
  });

  it('opens on the Info tab and moves between its five tabs', async () => {
    renderSongPage();
    await screen.findByRole('heading', { name: 'Get Lucky' });
    await screen.findByRole('tab', { name: 'Takes (1)' });
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Info',
      'Notes',
      'Chords',
      'Takes (1)',
      'Links',
    ]);
    expect(screen.getByRole('tab', { name: 'Info' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(screen.getByRole('tab', { name: 'Takes (1)' }));
    expect(await screen.findByRole('button', { name: 'Upload' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Takes' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Takes (1)' }).getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('says the date and the venue of each take, which the page does not say', async () => {
    renderSongPage('?tab=takes');
    const take = await screen.findByRole('button', { name: /3:20/ });
    await waitFor(() =>
      expect(take.textContent).toMatch(/24.*2026.*Le Petit Bain\s· 3:20\s· Hugo$/),
    );
  });

  it('lands an old address naming the retired Lineup tab on Info', async () => {
    renderSongPage('?tab=lineup');
    await screen.findByRole('heading', { name: 'Get Lucky' });
    expect(screen.getByRole('tab', { name: 'Info' }).getAttribute('aria-selected')).toBe('true');
  });

  it('opens the take the address selects in its sheet, over the Takes tab', async () => {
    renderSongPage('?take=take-1');
    const sheet = await screen.findByRole('dialog', { name: 'Take' });
    expect(within(sheet).getByRole('heading', { name: 'Get Lucky' })).toBeTruthy();

    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('says that the song cannot be found once another member deleted it', async () => {
    const client = createIsolatedQueryClient();
    renderSongPage('', client);
    await screen.findByRole('heading', { name: SONG.title });
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        new URL(request.url).pathname === '/api/songs'
          ? jsonResponse({ songs: [] })
          : answerSongApi(request),
      ),
    );
    void client.invalidateQueries({ queryKey: songKeys.all });
    expect(await screen.findByText('This song cannot be found.')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: SONG.title })).toBeNull();
  });

  it('keeps the form of a song another member deletes, and the words typed in it', async () => {
    const client = createIsolatedQueryClient();
    let songs: readonly unknown[] = [SONG];
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        new URL(request.url).pathname === '/api/songs'
          ? jsonResponse({ songs })
          : answerSongApi(request),
      ),
    );
    renderSongPage('/edit', client, <SongEditPage />);
    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Lucky' } });
    songs = [];
    await act(async () => await client.invalidateQueries({ queryKey: songKeys.all }));
    expect(screen.getByLabelText('Title')).toHaveProperty('value', 'Lucky');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    const told = await screen.findByText(/A change was not saved. Deleted:/);
    expect(told.textContent).toContain(`Songs · ${SONG.title}`);
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    expect(document.querySelector('[data-failure-notice]')?.textContent).toContain('Lucky');
    expect(stub.calls.some(({ method }) => method === 'PUT')).toBe(false);
  });

  it('says once that an edited song took a track another song holds, on the page it lands on', async () => {
    const answer = deferred<Response>();
    stub?.restore();
    stub = stubFetch(async (request) =>
      request.method === 'PUT' ? await answer.promise : answerSongApi(request),
    );
    renderSongPage('/edit', createIsolatedQueryClient(), <SongEditPage />);
    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Lucky' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByRole('tab', { name: 'Notes' });
    const shown: string[] = [];
    const watch = new MutationObserver(() => shown.push(document.body.textContent));
    watch.observe(document.body, { childList: true, subtree: true });
    const taken = { error: 'deezer-track-taken', songId: 'song-2', songTitle: 'One More Time' };
    answer.resolve(jsonResponse(taken, 409));
    await screen.findByText(/One More Time/);
    await flushTasks();
    watch.disconnect();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(shown.filter((text) => text.includes('could not be saved'))).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    expect(document.querySelector('[data-failure-notice]')?.textContent).toContain('Lucky');
  });
});
