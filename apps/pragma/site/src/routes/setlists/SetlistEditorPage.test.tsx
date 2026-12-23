// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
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

const activeStubs: FetchStub[] = [];

function stubSetlistApi(): void {
  const stub = stubFetch(async (request) => {
    const path = new URL(request.url).pathname;
    if (path === `/api/setlists/${SETLIST_ID}`) return jsonResponse({ setlist: SETLIST });
    if (path === `/api/setlists/${SETLIST_ID}/entries`) return jsonResponse({ entries: ENTRIES });
    if (path === '/api/songs') return jsonResponse({ songs: SONGS });
    return jsonResponse({ error: 'not-stubbed' }, 404);
  });
  activeStubs.push(stub);
}

function renderEditorPage(): void {
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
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

  it('says a refused key inside the open song sheet', async () => {
    stubSetlistApi();
    renderEditorPage();
    fireEvent.click(await screen.findByText('Take Five'));
    const sheet = await screen.findByRole('dialog', { name: 'Take Five' });
    const key = within(sheet).getByLabelText('Key');
    fireEvent.change(key, { target: { value: 'Dm' } });
    fireEvent.blur(key);
    expect(
      (await within(sheet).findByRole('alert', undefined, { timeout: 5_000 })).textContent,
    ).toBe('The change was not saved. Check the connection and try again.');
    expect(
      screen.getAllByText('The change was not saved. Check the connection and try again.'),
    ).toHaveLength(1);
  });

  it('says a refused energy inside the open song sheet, not on the page behind it', async () => {
    stubSetlistApi();
    renderEditorPage();
    fireEvent.click(await screen.findByText('Take Five'));
    const sheet = await screen.findByRole('dialog', { name: 'Take Five' });
    fireEvent.keyDown(within(sheet).getByRole('slider', { name: 'Energy' }), { key: 'ArrowRight' });
    expect((await within(sheet).findByRole('alert')).textContent).toBe(
      'The change was not saved. Check the connection and try again.',
    );
    expect(
      screen.getAllByText('The change was not saved. Check the connection and try again.'),
    ).toHaveLength(1);
  });
});
