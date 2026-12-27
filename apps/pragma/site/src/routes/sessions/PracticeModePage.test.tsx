// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { HEADER_HEIGHT_PROPERTY } from '../../lib/page-header-room.adapter';
import { recordProductEvent } from '../../observability/product-event.adapter';
import { PracticeModePage } from './PracticeModePage';

vi.mock('../../observability/product-event.adapter', () => ({
  recordProductEvent: vi.fn(),
}));
import { serializePracticePosition } from './practice-mode.core';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { EMPTY_BAND_ANSWERS } from '../../lib/band/fake-band-server.test-utils';

const SESSION = {
  id: 'session-today',
  kind: 'practice',
  date: new Date().toISOString(),
  preparedConcertId: null,
  venue: null,
  capacity: null,
  friendsCountPerMember: null,
};
const SETLIST = {
  id: 'setlist-1',
  name: 'Wednesday',
  status: 'locked',
  songCount: 2,
  sessionIds: [SESSION.id],
  sessionPlaces: [{ sessionId: SESSION.id, position: 0 }],
};
const SONGS = [
  { id: 'song-a', title: 'Superstition', artist: 'Stevie Wonder', defaultLineup: {} },
  { id: 'song-b', title: 'Valerie', artist: 'Amy Winehouse', defaultLineup: {} },
];
function entry(id: string, songId: string, position: number, setlistId = 'setlist-1') {
  return {
    id,
    setlistId,
    songId,
    position,
    lineupOverride: null,
    keyOverride: null,
    capo: null,
    notes: '',
    energy: null,
  };
}
const ENTRIES = [entry('entry-a', 'song-a', 0), entry('entry-b', 'song-b', 1)];
const REORDERED_ENTRIES = [entry('entry-b', 'song-b', 0), entry('entry-a', 'song-a', 1)];
const FIRST_HALF = { ...SETLIST, id: 'setlist-first', name: 'First half', songCount: 1 };
const ENCORE = {
  ...SETLIST,
  id: 'setlist-encore',
  name: 'Encore',
  songCount: 1,
  sessionPlaces: [{ sessionId: SESSION.id, position: 1 }],
};
const ENTRIES_OF_TWO_SETLISTS = [
  entry('entry-a', 'song-a', 0, FIRST_HALF.id),
  entry('entry-b', 'song-b', 0, ENCORE.id),
];
const TAKE = {
  id: 'take-1',
  songId: 'song-a',
  sessionId: SESSION.id,
  memberId: 'member-1',
  authorName: 'Hugo',
  objectKey: 'take/song-a/take-1.webm',
  contentType: 'audio/webm',
  durationSeconds: 200,
  recordedAt: SESSION.date,
  createdAt: SESSION.date,
  commentCount: 0,
};
interface PracticeAnswers {
  setlists: readonly unknown[];
  entries: readonly unknown[];
  comments: readonly unknown[];
  takes: readonly unknown[];
}
const answered: PracticeAnswers = {
  setlists: [SETLIST],
  entries: ENTRIES,
  comments: [],
  takes: [],
};
const PRACTICE_STORAGE_KEY = `pragma.practice.${SESSION.id}`;

function answerPracticeApi(request: Request): Response {
  const { pathname } = new URL(request.url);
  if (pathname === '/api/sessions') return jsonResponse({ sessions: [SESSION] });
  if (pathname === '/api/setlists') return jsonResponse({ setlists: answered.setlists });
  if (pathname === '/api/setlists/entries') return jsonResponse({ entries: answered.entries });
  if (pathname === '/api/songs') return jsonResponse({ songs: SONGS });
  if (pathname === '/api/members') return jsonResponse({ members: [] });
  if (pathname === '/api/instruments') return jsonResponse({ instruments: [] });
  if (pathname === '/api/transition-comments') return jsonResponse({ comments: answered.comments });
  if (pathname === '/api/takes') return jsonResponse({ takes: answered.takes });
  return jsonResponse(EMPTY_BAND_ANSWERS[pathname] ?? {});
}

function renderPracticeMode(queryClient = createIsolatedQueryClient()): void {
  render(
    <BandProvider isSendingChanges client={queryClient}>
      <MemoryRouter initialEntries={[`/sessions/${SESSION.id}/practice`]}>
        <Routes>
          <Route path="/sessions/:sessionId/practice" element={<PracticeModePage />} />
          <Route path="/sessions/:sessionId" element={<p>Session page</p>} />
        </Routes>
      </MemoryRouter>
    </BandProvider>,
  );
}

// @FollowsBlueprint test-component-render
describe('practice mode', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    localStorage.clear();
    answered.setlists = [SETLIST];
    answered.entries = ENTRIES;
    answered.comments = [];
    answered.takes = [];
    stub = stubFetch((request) => Promise.resolve(answerPracticeApi(request)));
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('keeps room under its pinned header, so the title of the current song shows', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ height: 101 }),
    );
    renderPracticeMode();
    await screen.findByRole('heading', { name: 'Superstition' });
    const rootStyle = document.documentElement.style;
    expect(rootStyle.getPropertyValue(HEADER_HEIGHT_PROPERTY)).toBe('101px');
    vi.restoreAllMocks();
  });

  it('fits the screen, and scrolls its takes alone', async () => {
    renderPracticeMode();
    await screen.findByRole('heading', { name: 'Superstition' });
    expect(document.querySelector('[data-fits-screen]')).not.toBeNull();
    const takes = screen.getByRole('region', { name: 'Takes of this song at this practice' });
    expect(takes.querySelectorAll('.overflow-y-auto')).toHaveLength(1);
    expect(document.querySelectorAll('.overflow-y-auto')).toHaveLength(1);
  });

  it('gives up a line of each note on a short screen before the takes lose their row', async () => {
    answered.entries = [{ ...ENTRIES[0], notes: 'Capo 2, then no drums' }, ENTRIES[1]];
    answered.comments = [{ songAId: 'song-a', songBId: 'song-b', comment: 'Hold the last chord' }];
    renderPracticeMode();
    const notes = [
      await screen.findByText('Capo 2, then no drums'),
      await screen.findByText('Into the next song: Hold the last chord'),
    ];
    for (const { classList } of notes) {
      expect(classList.contains('line-clamp-2')).toBe(true);
      expect(classList.contains('compact-screen:line-clamp-1')).toBe(true);
    }
    const takes = screen.getByRole('region', { name: 'Takes of this song at this practice' });
    expect(takes.querySelector('.overflow-y-auto')?.classList.contains('min-h-15')).toBe(true);
    expect(takes.classList.contains('min-h-20.5')).toBe(true);
    expect(takes.classList.contains('min-h-0')).toBe(false);
  });

  it('puts the two notes side by side on a short screen, so the next song keeps its lines', async () => {
    answered.entries = [{ ...ENTRIES[0], notes: 'Capo 2, then no drums' }, ENTRIES[1]];
    answered.comments = [{ songAId: 'song-a', songBId: 'song-b', comment: 'Hold the last chord' }];
    renderPracticeMode();
    const note = await screen.findByText('Capo 2, then no drums');
    const notes = note.closest('.empty\\:hidden');
    expect(notes?.contains(await screen.findByText(/Hold the last chord/))).toBe(true);
    expect(notes?.classList.contains('compact-screen:grid-flow-col')).toBe(true);
    expect(notes?.classList.contains('compact-screen:auto-cols-fr')).toBe(true);
  });

  it('writes the next song whole, under the takes', async () => {
    renderPracticeMode();
    const next = await screen.findByText(/^Next: Valerie/);
    expect(next.classList.contains('break-words')).toBe(true);
    expect(next.title).toBe(next.textContent);
    expect(next.parentElement?.parentElement?.querySelector(':scope > button')).toBeNull();
    const takes = screen.getByRole('region', { name: 'Takes of this song at this practice' });
    expect(takes.contains(next)).toBe(false);
  });

  it('leaves the date and the session out of its takes, which are all of this practice', async () => {
    answered.takes = [TAKE];
    renderPracticeMode();
    const take = await screen.findByRole('button', { name: /3:20/ });
    expect(take.textContent).toMatch(/^3:20\s· Hugo$/);
  });

  it('starts on the first song, and Next song moves on without writing to the server', async () => {
    renderPracticeMode();
    expect(await screen.findByRole('heading', { name: 'Superstition' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Song 1 of 2' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Chords' }).getAttribute('href')).toContain('/scene');
    expect(screen.getByRole('button', { name: 'Note' }).hasAttribute('aria-pressed')).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Next song' }));

    expect(await screen.findByRole('heading', { name: 'Valerie' })).toBeTruthy();
    expect(stub?.calls.every((request) => request.method === 'GET')).toBe(true);
  });

  it('shows Next song from its title, wherever the page was scrolled to', async () => {
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    renderPracticeMode();
    await screen.findByRole('heading', { name: 'Superstition' });
    fireEvent.click(screen.getByRole('button', { name: 'Next song' }));
    await screen.findByRole('heading', { name: 'Valerie' });
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, left: 0 });
  });

  it('writes the quick note to the setlist entry of the current song', async () => {
    renderPracticeMode();
    await screen.findByRole('heading', { name: 'Superstition' });
    fireEvent.click(screen.getByRole('button', { name: 'Next song' }));
    await screen.findByRole('heading', { name: 'Valerie' });

    fireEvent.click(screen.getByRole('button', { name: 'Note' }));
    fireEvent.change(await screen.findByLabelText('Notes'), { target: { value: 'Slower intro' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    const write = await waitFor(() => {
      const sent = stub?.calls.find((request) => request.method === 'PUT');
      if (sent === undefined) throw new Error('no entry write yet');
      return sent;
    });
    expect(new URL(write.url).pathname).toBe(`/api/setlists/${SETLIST.id}/entries/entry-b`);
    expect(await write.clone().json()).toStrictEqual({
      notes: 'Slower intro',
      seen: { notes: '' },
    });
  });

  it('sends what was typed during a save once the note sheet is closed', async () => {
    const firstAnswer = deferred<Response>();
    const writes: Request[] = [];
    stub?.restore();
    stub = stubFetch(async (request) => {
      if (request.method === 'GET') return answerPracticeApi(request);
      writes.push(request.clone());
      const isFirstSave = writes.length === 1;
      return isFirstSave ? await firstAnswer.promise : jsonResponse({ entry: ENTRIES[0] });
    });
    renderPracticeMode();
    fireEvent.click(await screen.findByRole('button', { name: 'Note' }));
    const notes = await screen.findByLabelText('Notes');
    fireEvent.change(notes, { target: { value: 'Slower' } });
    await waitFor(() => expect(writes).toHaveLength(1), { timeout: 3_000 });
    fireEvent.change(notes, { target: { value: 'Slower intro' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    firstAnswer.resolve(jsonResponse({ entry: ENTRIES[0] }));
    await waitFor(() => expect(writes).toHaveLength(2));
    expect(await writes[1]?.json()).toStrictEqual({
      notes: 'Slower intro',
      seen: { notes: 'Slower' },
    });
  });

  it.each([
    ['its song', () => ENTRIES.slice(1), 'Valerie'],
    ['every song', () => [], /^Available on the day/],
  ])(
    'keeps the note sheet open over its text when another member removes %s',
    async (_case, left, shownBehind) => {
      const client = createIsolatedQueryClient();
      renderPracticeMode(client);
      fireEvent.click(await screen.findByRole('button', { name: 'Note' }));
      const sheet = await screen.findByRole('dialog', { name: /Superstition/ });
      fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'Slower' } });
      answered.entries = left();
      await act(async () => await client.refetchQueries());
      expect(await screen.findByText(shownBehind, { selector: 'section *' })).toBeTruthy();
      expect(sheet.isConnected).toBe(true);
      expect(screen.getByLabelText('Notes')).toHaveProperty('value', 'Slower');
    },
  );

  it('resumes on the song it was on after a reload the same day', async () => {
    const stored = serializePracticePosition(
      [
        { entryId: 'entry-a', songId: 'song-a', setlistId: SETLIST.id, setlistName: SETLIST.name },
        { entryId: 'entry-b', songId: 'song-b', setlistId: SETLIST.id, setlistName: SETLIST.name },
      ],
      1,
      new Date(),
    );
    localStorage.setItem(PRACTICE_STORAGE_KEY, stored ?? '');
    renderPracticeMode();
    expect(await screen.findByRole('heading', { name: 'Valerie' })).toBeTruthy();
  });

  it('offers End the practice on the last song, which returns to the session page', async () => {
    renderPracticeMode();
    fireEvent.click(await screen.findByRole('button', { name: 'Next song' }));
    await screen.findByRole('heading', { name: 'Valerie' });
    fireEvent.click(screen.getByRole('button', { name: 'Practice actions' }));
    expect(screen.getByRole('menuitem', { name: 'End the practice' })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('button', { name: 'Next song' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'End the practice' }));
    expect(await screen.findByText('Session page')).toBeTruthy();
    expect(localStorage.getItem(PRACTICE_STORAGE_KEY)).toBeNull();
    expect(recordProductEvent).toHaveBeenCalledExactlyOnceWith('practice_mode_ended', {
      songs_moved_through: 2,
    });
  });

  it('keeps the song shown on arrival current when the setlist is reordered elsewhere', async () => {
    const queryClient = createIsolatedQueryClient();
    renderPracticeMode(queryClient);
    expect(await screen.findByRole('heading', { name: 'Superstition' })).toBeTruthy();
    answered.entries = REORDERED_ENTRIES;
    await act(async () => {
      await queryClient.refetchQueries();
    });
    expect(await screen.findByRole('button', { name: 'Song 2 of 2' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Superstition' })).toBeTruthy();
  });

  it('names the setlist of the current song when the practice plays several', async () => {
    answered.setlists = [FIRST_HALF, ENCORE];
    answered.entries = ENTRIES_OF_TWO_SETLISTS;
    renderPracticeMode();
    const position = await screen.findByRole('button', { name: 'Song 1 of 2 · First half' });
    expect(position.classList.contains('whitespace-normal')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Next song' }));
    expect(await screen.findByRole('button', { name: 'Song 2 of 2 · Encore' })).toBeTruthy();
  });
});
