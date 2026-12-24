import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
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

const BREAKS = [
  { id: 'pause', setlistId: SETLIST_ID, label: 'Pause', position: 1, songsBefore: 1 },
];

const activeStubs: FetchStub[] = [];

function stubSetlistApi(deletion?: Promise<Response>): FetchStub {
  const stub = stubFetch(async (request) => {
    if (request.method === 'DELETE' && deletion !== undefined) return await deletion;
    const path = new URL(request.url).pathname;
    if (path === `/api/setlists/${SETLIST_ID}`) return jsonResponse({ setlist: SETLIST });
    if (path === `/api/setlists/${SETLIST_ID}/entries`) return jsonResponse({ entries: ENTRIES });
    if (path === `/api/setlists/${SETLIST_ID}/breaks`) return jsonResponse({ breaks: BREAKS });
    if (path === '/api/songs') return jsonResponse({ songs: SONGS });
    return jsonResponse({ error: 'not-stubbed' }, 404);
  });
  activeStubs.push(stub);
  return stub;
}

async function deleteFromTheMenu(): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: /Delete/u }));
  const dialog = within(screen.getByRole('alertdialog'));
  fireEvent.click(dialog.getByRole('button', { name: /Delete/u }));
}

function renderEditorPage(): void {
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <MemoryRouter initialEntries={[`/setlists/${SETLIST_ID}`]}>
        <Routes>
          <Route
            path="/setlists/:setlistId"
            element={
              <>
                <Link to="/tasks">Leave</Link>
                <SetlistEditorPage />
              </>
            }
          />
          <Route path="/setlists" element={<p>All setlists</p>} />
          <Route path="/tasks" element={<p>All tasks</p>} />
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
    fireEvent.click(within(header).getByRole('tab', { name: 'Lineup' }));
    expect(within(header).getByRole('tab', { name: 'Lineup' }).getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it.each([
    ['opens the setlists once the deletion is accepted', false, 200, 'All setlists'],
    ['leaves a member where they went before the answer', true, 200, 'All tasks'],
    ['says a refused deletion', false, 500, /was not deleted/u],
  ])('%s', async (_name, isLeaving, status, shown) => {
    const answer = deferred<Response>();
    const stub = stubSetlistApi(answer.promise);
    renderEditorPage();
    await deleteFromTheMenu();
    await waitFor(() => expect(stub.calls.some((call) => call.method === 'DELETE')).toBe(true));
    if (isLeaving) fireEvent.click(screen.getByText('Leave'));
    answer.resolve(jsonResponse({}, status));
    await flushTasks();

    expect(await screen.findByText(shown)).toBeTruthy();
  });

  it('stops saying a song was removed once its removal is refused', async () => {
    const answer = deferred<Response>();
    stubSetlistApi(answer.promise);
    renderEditorPage();
    fireEvent.click(await screen.findByRole('button', { name: 'More for Take Five' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Remove from the setlist' }));
    expect(await screen.findByText(/removed from the setlist/u)).toBeTruthy();
    answer.resolve(jsonResponse({}, 500));

    expect(await screen.findByText(/The song was not removed/u)).toBeTruthy();
    expect(screen.queryByText(/removed from the setlist/u)).toBeNull();
  });

  it('adds no second song when Undo comes before the removal is refused', async () => {
    const answer = deferred<Response>();
    const stub = stubSetlistApi(answer.promise);
    renderEditorPage();
    fireEvent.click(await screen.findByRole('button', { name: 'More for Take Five' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Remove from the setlist' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    answer.resolve(jsonResponse({}, 500));

    expect(await screen.findByText(/The song was not removed/u)).toBeTruthy();
    await flushTasks();
    expect(screen.queryByText(/not put back/u)).toBeNull();
    expect(
      screen
        .getAllByRole('button', { name: /^More for/u })
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['More for Take Five', 'More for this break', 'More for So What']);
    expect(stub.calls.some((call) => call.method === 'POST')).toBe(false);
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
    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      'The running order could not be copied to the clipboard.',
    );
    expect(screen.queryByRole('status')).toBeNull();
  });
});
