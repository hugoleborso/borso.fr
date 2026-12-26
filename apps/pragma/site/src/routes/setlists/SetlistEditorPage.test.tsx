// @vitest-environment jsdom
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  flushTasks,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { TEXT_SAVE_PAUSE_MS } from '../../components/molecules/latest-text-save.hook';
import { sessionKeys } from '../../lib/queries/sessions.queries';
import { setlistKeys } from '../../lib/queries/setlists.queries';
import { songKeys } from '../../lib/queries/songs.queries';
import { SetlistEditorPage } from './SetlistEditorPage';

const SETLIST_ID = 'aaaaaaaa-1111-4111-8111-111111111111';
const TAKE_FIVE_ID = 'bbbbbbbb-2222-4222-8222-222222222222';
const SO_WHAT_ID = 'cccccccc-3333-4333-8333-333333333333';

const SETLIST = { id: SETLIST_ID, name: 'Concert', status: null };

function song(id: string, title: string, artist: string, tonalityStart: string | null) {
  return {
    id,
    title,
    artist,
    tonalityStart,
    tonalityEnd: null,
    durationSeconds: 300,
    defaultLineup: {},
  };
}

function entry(position: number, songId: string, keyOverride: string | null) {
  return {
    id: `0000000${String(position)}-4444-4444-8444-444444444444`,
    setlistId: SETLIST_ID,
    songId,
    position,
    energy: null,
    keyOverride,
    capo: null,
    notes: '',
    lineupOverride: null,
  };
}

const SONGS = [
  song(TAKE_FIVE_ID, 'Take Five', 'Dave Brubeck', 'Ebm'),
  song(SO_WHAT_ID, 'So What', 'Miles Davis', null),
];
const ENTRIES = [entry(0, TAKE_FIVE_ID, null), entry(1, SO_WHAT_ID, 'Dm')];

const activeStubs: FetchStub[] = [];

function stubSetlistApi(
  answerWrite: (write: Request) => Promise<Response> = () =>
    Promise.resolve(jsonResponse({ error: 'not-stubbed' }, 404)),
): void {
  const stub = stubFetch(async (request) => {
    if (request.method !== 'GET') return await answerWrite(request);
    const path = new URL(request.url).pathname;
    if (path === `/api/setlists/${SETLIST_ID}`) return jsonResponse({ setlist: SETLIST });
    if (path === `/api/setlists/${SETLIST_ID}/entries`) return jsonResponse({ entries: ENTRIES });
    if (path === '/api/songs') return jsonResponse({ songs: SONGS });
    return jsonResponse({ error: 'not-stubbed' }, 404);
  });
  activeStubs.push(stub);
}

function isWrite({ method }: Request): boolean {
  return method !== 'GET';
}

function renderEditorPage(client = createIsolatedQueryClient()): void {
  render(
    <QueryClientProvider client={client}>
      <FailureNotice />
      <MemoryRouter initialEntries={[`/setlists/${SETLIST_ID}`]}>
        <Routes>
          <Route path="/setlists/:setlistId" element={<SetlistEditorPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function stubClipboard(writeText: ReturnType<typeof vi.fn>): ReturnType<typeof vi.fn> {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  return writeText;
}

async function copyOrderFromTheMenu(): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Copy order' }));
}

// @FollowsBlueprint test-component-render
describe('the setlist editor page', () => {
  afterEach(() => {
    cleanup();
    for (const stub of activeStubs.splice(0)) stub.restore();
  });

  it('pins the view tabs with the title, so the list slides under them', async () => {
    stubSetlistApi();
    renderEditorPage();
    const title = await screen.findByRole('heading', { level: 1, name: 'Concert' });
    const header = title.closest('header');
    if (header === null) throw new Error('no page header');
    expect(
      within(header)
        .getAllByRole('tab')
        .map((tab) => tab.textContent),
    ).toEqual(['Songs', 'Lineup', 'My part']);
    expect(document.querySelector('[data-fits-screen]')).toBeNull();
    fireEvent.click(within(header).getByRole('tab', { name: 'Lineup' }));
    expect(document.querySelector('[data-fits-screen]')).not.toBeNull();
    expect(within(header).getByRole('tab', { name: 'Lineup' }).getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('names the concert once, on the way back to it, and not again under the title', async () => {
    stubSetlistApi();
    const client = createIsolatedQueryClient();
    const concert = { id: 'concert-1', kind: 'concert', date: '2026-12-24', venue: null };
    client.setQueryData(sessionKeys.list(), { sessions: [concert] });
    client.setQueryData(setlistKeys.list(), {
      setlists: [{ ...SETLIST, status: 'locked', songCount: 2, sessionIds: [concert.id] }],
    });
    renderEditorPage(client);
    const title = await screen.findByRole('heading', { level: 1, name: 'Concert' });
    const header = title.closest('header');
    if (header === null) throw new Error('no page header');
    expect(
      within(header)
        .getAllByText(/Dec/u)
        .map((name) => name.closest('a')),
    ).toEqual([within(header).getByRole('link', { name: /^Concert · .*Dec/u })]);
    await waitFor(() => expect(title.nextElementSibling?.textContent).toMatch(/^2\ssongs/u));
  });

  it('puts a song back after the one before it, whose removal was refused meanwhile', async () => {
    const refusal = deferred<Response>();
    const restored = vi.fn();
    stubSetlistApi(async (write) => {
      if (write.method === 'POST') restored(await write.clone().json());
      if (write.method === 'POST') return jsonResponse({ entry: ENTRIES[1] }, 201);
      const isFirstSong = write.url.endsWith(ENTRIES[0]?.id ?? '');
      return isFirstSong ? await refusal.promise : jsonResponse({ ok: true });
    });
    renderEditorPage();
    for (const title of ['Take Five', 'So What']) {
      fireEvent.click(await screen.findByRole('button', { name: `More for ${title}` }));
      fireEvent.click(screen.getByRole('menuitem', { name: 'Remove from the setlist' }));
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: `More for ${title}` })).toBeNull(),
      );
    }
    refusal.resolve(jsonResponse({ error: 'refused' }, 409));
    await screen.findByRole('button', { name: 'More for Take Five' });

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(restored).toHaveBeenCalled());

    expect(restored).toHaveBeenCalledWith(
      expect.objectContaining({ precedingIds: [ENTRIES[0]?.id] }),
    );
    expect(
      screen
        .getAllByRole('button', { name: /^More for/u })
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['More for Take Five', 'More for So What']);
  });

  it('copies the running order with each key, and says so', async () => {
    const writeText = stubClipboard(vi.fn().mockResolvedValue(undefined));
    stubSetlistApi();
    renderEditorPage();
    await copyOrderFromTheMenu();
    expect(await screen.findByRole('status')).toHaveProperty('textContent', 'Copied!');
    expect(writeText).toHaveBeenCalledExactlyOnceWith(
      '1. Take Five — Dave Brubeck (Ebm)\n2. So What — Miles Davis (Dm)',
    );
  });

  it('says the order could not be copied when the browser refuses', async () => {
    stubClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    stubSetlistApi();
    renderEditorPage();
    await copyOrderFromTheMenu();
    expect(
      await screen.findByText('The running order could not be copied to the clipboard.'),
    ).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('says a refused key over the open song sheet', async () => {
    stubSetlistApi();
    renderEditorPage();
    fireEvent.click(await screen.findByText('Take Five'));
    const sheet = await screen.findByRole('dialog', { name: 'Take Five' });
    const key = within(sheet).getByLabelText('Key');
    fireEvent.change(key, { target: { value: 'Dm' } });
    fireEvent.blur(key);
    expect(
      await screen.findAllByText('The change could not be saved. Try again.', undefined, {
        timeout: 5_000,
      }),
    ).toHaveLength(1);
  });

  it.each([
    ['Notes', 'Slow', 'Slow intro', { notes: 'Slow intro' }],
    ['Key', 'D', 'Dm', { keyOverride: 'Dm' }],
    ['Capo', '1', '2', { capo: 2 }],
  ])(
    'sends what was typed in %s during a save once the sheet is closed',
    async (label, firstText, lastText, sentPatch) => {
      const writes: Request[] = [];
      const firstAnswer = deferred<Response>();
      stubSetlistApi(async (request) => {
        writes.push(request.clone());
        const isFirstSave = writes.length === 1;
        return isFirstSave ? await firstAnswer.promise : jsonResponse({ entry: ENTRIES[0] });
      });
      renderEditorPage();
      fireEvent.click(await screen.findByText('Take Five'));
      const sheet = await screen.findByRole('dialog', { name: 'Take Five' });
      const field = within(sheet).getByLabelText(label);
      fireEvent.change(field, { target: { value: firstText } });
      await waitFor(() => expect(writes).toHaveLength(1), { timeout: 3_000 });
      fireEvent.change(field, { target: { value: lastText } });
      fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
      expect(screen.queryByRole('dialog', { name: 'Take Five' })).toBeNull();
      firstAnswer.resolve(jsonResponse({ entry: ENTRIES[0] }));
      await waitFor(() => expect(writes).toHaveLength(2));
      expect(await writes[1]?.json()).toStrictEqual(sentPatch);
    },
  );

  it('says a refused energy although a capo typed meanwhile was saved', async () => {
    const energyAnswer = deferred<Response>();
    const sent: unknown[] = [];
    stubSetlistApi(async (request) => {
      sent.push(await request.clone().json());
      return sent.length === 1
        ? await energyAnswer.promise
        : jsonResponse({ entry: { ...ENTRIES[0], capo: 2 } });
    });
    renderEditorPage();
    fireEvent.click(await screen.findByText('Take Five'));
    const sheet = await screen.findByRole('dialog', { name: 'Take Five' });
    fireEvent.keyDown(within(sheet).getByRole('slider', { name: 'Energy' }), { key: 'ArrowRight' });
    await waitFor(() => expect(sent).toHaveLength(1));
    const capo = within(sheet).getByLabelText('Capo');
    fireEvent.change(capo, { target: { value: '2' } });
    fireEvent.blur(capo);
    await new Promise((resolve) => setTimeout(resolve, TEXT_SAVE_PAUSE_MS));
    energyAnswer.resolve(jsonResponse({ error: 'refused' }, 422));
    await waitFor(() => expect(sent).toHaveLength(2), { timeout: 3_000 });
    expect(sent[1]).toStrictEqual({ capo: 2 });
    await flushTasks();
    expect(screen.getByText('The change could not be saved. Try again.')).toBeTruthy();
  });

  it('keeps the song sheet open over a note not saved when another member removes the song', async () => {
    stubSetlistApi();
    const client = createIsolatedQueryClient();
    renderEditorPage(client);
    fireEvent.click(await screen.findByText('Take Five'));
    const sheet = await screen.findByRole('dialog', { name: 'Take Five' });
    fireEvent.change(within(sheet).getByLabelText('Notes'), { target: { value: 'Slow intro' } });
    act(() => {
      client.setQueryData(setlistKeys.entriesOf(SETLIST_ID), { entries: ENTRIES.slice(1) });
    });
    await within(sheet).findByText(/Not saved/, undefined, { timeout: 5_000 });
    expect(sheet.isConnected).toBe(true);
    expect(within(sheet).getByLabelText('Notes')).toHaveProperty('value', 'Slow intro');
  });

  it('says a refused energy over the open song sheet', async () => {
    stubSetlistApi();
    renderEditorPage();
    fireEvent.click(await screen.findByText('Take Five'));
    const sheet = await screen.findByRole('dialog', { name: 'Take Five' });
    fireEvent.keyDown(within(sheet).getByRole('slider', { name: 'Energy' }), { key: 'ArrowRight' });
    expect(
      await screen.findAllByText('The change could not be saved. Try again.', undefined, {
        timeout: 5_000,
      }),
    ).toHaveLength(1);
  });

  it('tells a refused note while the member is on another tab of the song sheet', async () => {
    const answer = deferred<Response>();
    stubSetlistApi(() => answer.promise);
    renderEditorPage();
    fireEvent.click(await screen.findByText('Take Five'));
    const sheet = await screen.findByRole('dialog', { name: 'Take Five' });
    const notes = within(sheet).getByLabelText('Notes');
    fireEvent.change(notes, { target: { value: 'Slow' } });
    fireEvent.blur(notes);
    await waitFor(() => expect(activeStubs.at(-1)?.calls.some(isWrite)).toBe(true), {
      timeout: 3_000,
    });
    fireEvent.click(within(sheet).getByRole('tab', { name: /Lineup/ }));
    answer.resolve(jsonResponse({ error: 'invalid' }, 422));
    expect(await screen.findByText('The change could not be saved. Try again.')).toBeTruthy();
    expect(screen.queryByText('Not saved')).toBeNull();
  });

  it('tells a refresh answered 404 while the page still shows the saved setlist', async () => {
    const client = createIsolatedQueryClient();
    client.setQueryData(setlistKeys.detail(SETLIST_ID), { setlist: SETLIST });
    client.setQueryData(setlistKeys.entriesOf(SETLIST_ID), { entries: ENTRIES });
    client.setQueryData(songKeys.list(), { songs: SONGS });
    const stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'gone' }, 404)));
    activeStubs.push(stub);
    renderEditorPage(client);
    void client.invalidateQueries({ queryKey: setlistKeys.detail(SETLIST_ID) });
    expect(await screen.findByText('Take Five')).toBeTruthy();
    expect(
      await screen.findByText('Something on this page cannot be found. It may have been deleted.'),
    ).toBeTruthy();
  });
});
