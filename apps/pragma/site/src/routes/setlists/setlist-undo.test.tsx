// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { createFakeRecordDatabase } from '../../lib/fake-record-database.test-utils';
import { deferred, jsonResponse, stubFetch } from '../../lib/queries/queries.test-utils';

const SETLIST_ID = 'aaaaaaaa-1111-4111-8111-111111111111';
const BREAK_ID = 'pppppppp';
const TITLES = ['One', 'Two', 'Three'];
const REFUSED_CHANGE = 'The change could not be saved. Try again.';
const restorationSchema = z.object({ id: z.string(), precedingIds: z.array(z.string()) });

function buildEntry(title: string, position: number) {
  const settings = { energy: null, keyOverride: null, capo: null, notes: '', lineupOverride: null };
  return { id: title, setlistId: SETLIST_ID, songId: `song-${title}`, position, ...settings };
}

function buildSong(title: string) {
  const music = { tonalityStart: null, tonalityEnd: null, durationSeconds: 300, defaultLineup: {} };
  return { id: `song-${title}`, title, artist: 'Band', ...music };
}

type AnswerWrite = (write: Request) => Promise<Response | null>;

function createServer(answerFirst: AnswerWrite) {
  let runningOrder = ['One', 'Two', BREAK_ID, 'Three'];
  const isSong = (id: string): boolean => id !== BREAK_ID;
  const listBreaks = () => {
    const position = runningOrder.indexOf(BREAK_ID);
    return [
      { id: BREAK_ID, setlistId: SETLIST_ID, label: 'Pause', position, songsBefore: position },
    ];
  };
  const restore = (id: string, precedingIds: readonly string[]): void => {
    const others = runningOrder.filter((other) => other !== id);
    const index = others.findLastIndex((other) => precedingIds.includes(other)) + 1;
    runningOrder = others.toSpliced(index, 0, id);
  };
  const read = (path: string): Response => {
    if (path.endsWith('/entries')) {
      return jsonResponse({ entries: runningOrder.filter(isSong).map(buildEntry) });
    }
    if (path.endsWith('/breaks')) return jsonResponse({ breaks: listBreaks() });
    if (path === '/api/songs') return jsonResponse({ songs: TITLES.map(buildSong) });
    if (path !== `/api/setlists/${SETLIST_ID}`) return jsonResponse({ error: 'not-stubbed' }, 404);
    return jsonResponse({ setlist: { id: SETLIST_ID, name: 'Concert', status: null } });
  };
  const write = async (request: Request): Promise<Response> => {
    if (request.method === 'DELETE') {
      runningOrder = runningOrder.filter((id) => !request.url.endsWith(id));
      return jsonResponse({ ok: true });
    }
    const body: unknown = await request.json();
    if (request.method === 'POST') {
      const { id, precedingIds } = restorationSchema.parse(body);
      restore(id, precedingIds);
      return jsonResponse({ entry: buildEntry(id, 0) }, 201);
    }
    return jsonResponse({ error: 'not-stubbed' }, 404);
  };
  return {
    listIds: () => runningOrder,
    handle: async (request: Request): Promise<Response> => {
      if (request.method === 'GET') return read(new URL(request.url).pathname);
      return (await answerFirst(request.clone())) ?? (await write(request));
    },
  };
}

async function openSetlist(server: ReturnType<typeof createServer>) {
  vi.resetModules();
  vi.stubGlobal('indexedDB', createFakeRecordDatabase('key'));
  await import('../../i18n/i18n.setup');
  const { queryClient } = await import('../../lib/query-client.setup');
  const { outbox } = await import('../../lib/api.client');
  const { rememberSessionMarker, rememberSessionMember } =
    await import('../../lib/session-marker.adapter');
  const { SetlistEditorPage } = await import('./SetlistEditorPage');
  rememberSessionMarker();
  rememberSessionMember('member-1');
  stubFetch(server.handle);
  void outbox.load();
  render(
    <QueryClientProvider client={queryClient}>
      <FailureNotice />
      <MemoryRouter initialEntries={[`/setlists/${SETLIST_ID}`]}>
        <Routes>
          <Route path="/setlists/:setlistId" element={<SetlistEditorPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByRole('textbox', { name: 'Break label' });
}

async function removeSong(title: string): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: `More for ${title}` }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Remove from the setlist' }));
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: `More for ${title}` })).toBeNull(),
  );
}

function readShownItems(): (string | undefined)[] {
  const moreButtons = document.querySelectorAll('[aria-label^="More for"]');
  return [...moreButtons].map((button) =>
    button.getAttribute('aria-label')?.replace('More for ', ''),
  );
}

// @FollowsBlueprint test-component-render
describe('the undo of a song removal', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    cleanup();
    globalThis.fetch = originalFetch;
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('puts song and break back in place when an earlier removal is refused after the tap', async () => {
    const refusal = deferred<Response>();
    const server = createServer(async (write) =>
      write.url.endsWith('One') ? await refusal.promise : null,
    );
    await openSetlist(server);
    await removeSong('One');
    await removeSong('Two');

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    refusal.resolve(jsonResponse({ error: 'refused' }, 409));

    await waitFor(() => expect(server.listIds()).toEqual(['One', 'Two', BREAK_ID, 'Three']));
    await waitFor(() => expect(readShownItems()).toEqual(['One', 'Two', 'this break', 'Three']));
  });

  it('puts both back in place in one request, before the removal is answered', async () => {
    const answer = deferred<null>();
    const writes = vi.fn();
    const server = createServer(async (write) => {
      writes(write.method);
      return await answer.promise;
    });
    await openSetlist(server);
    await removeSong('Two');

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    answer.resolve(null);

    await waitFor(() => expect(writes.mock.calls).toEqual([['DELETE'], ['POST']]));
    await waitFor(() => expect(server.listIds()).toEqual(['One', 'Two', BREAK_ID, 'Three']));
    await waitFor(() => expect(readShownItems()).toEqual(['One', 'Two', 'this break', 'Three']));
  });

  it('keeps song and break in place when a removal made after the undo is refused', async () => {
    const refusal = deferred<Response>();
    const server = createServer(async (write) =>
      write.url.endsWith('Three') ? await refusal.promise : null,
    );
    await openSetlist(server);
    await removeSong('Two');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await screen.findByRole('button', { name: 'More for Two' });
    await removeSong('Three');

    refusal.resolve(jsonResponse({ error: 'refused' }, 409));

    await waitFor(() => expect(readShownItems()).toEqual(['One', 'Two', 'this break', 'Three']));
    expect(server.listIds()).toEqual(['One', 'Two', BREAK_ID, 'Three']);
  });

  it('takes song and break back when the server refuses the undo', async () => {
    const server = createServer(async (write) =>
      write.method === 'POST' ? jsonResponse({ error: 'refused' }, 409) : null,
    );
    await openSetlist(server);
    await removeSong('Two');

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await screen.findByText(REFUSED_CHANGE);

    await waitFor(() => expect(readShownItems()).toEqual(['One', 'this break', 'Three']));
  });

  it('keeps the break where a later removal left it when an earlier one is refused', async () => {
    const refusal = deferred<Response>();
    const pending = deferred<Response>();
    const server = createServer(async (write) =>
      write.url.endsWith('One') ? await refusal.promise : await pending.promise,
    );
    await openSetlist(server);
    await removeSong('One');
    await removeSong('Two');

    refusal.resolve(jsonResponse({ error: 'refused' }, 409));
    await screen.findByText(REFUSED_CHANGE);
    expect(screen.queryByText(/“Two” removed/u)).not.toBeNull();

    expect(readShownItems()).toEqual(['this break', 'Three']);
  });

  it('puts song and break back, and offers no undo, when the server refuses the removal', async () => {
    const refusal = deferred<Response>();
    await openSetlist(createServer(async () => await refusal.promise));
    await removeSong('One');
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeNull();

    refusal.resolve(jsonResponse({ error: 'refused' }, 409));
    await screen.findByText(REFUSED_CHANGE);

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull());
    await waitFor(() => expect(readShownItems()).toEqual(['One', 'Two', 'this break', 'Three']));
  });
});
