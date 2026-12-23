// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createFakeRecordDatabase } from './fake-record-database.test-utils';
import type { EntriesCache } from './queries/setlists.utils';

const SETLIST_ID = '00000000-0000-4000-8000-000000000001';
const ENTRIES_PATH = `/api/setlists/${SETLIST_ID}/entries`;

const batchSchema = z.object({ songIds: z.array(z.string()), entryIds: z.array(z.string()) });
const orderSchema = z.object({ entryIds: z.array(z.string()) });

function buildEntry(id: string, songId: string) {
  const settings = { energy: null, keyOverride: null, capo: null, notes: '', lineupOverride: null };
  return { id, songId, position: 0, ...settings };
}

function createSetlistServer() {
  let runningOrder = [buildEntry('first', 'song-1'), buildEntry('second', 'song-2')];
  const listEntries = () => runningOrder.map((entry, position) => ({ ...entry, position }));
  const received: string[] = [];
  return {
    received,
    songs: () => runningOrder.map((entry) => entry.songId),
    handle: async (request: Request): Promise<Response> => {
      const { pathname } = new URL(request.url);
      if (request.method === 'GET') return Response.json({ entries: listEntries() });
      received.push(`${request.method} ${pathname}`);
      const body: unknown = await request.json();
      if (pathname === `${ENTRIES_PATH}/batch`) {
        const { songIds, entryIds } = batchSchema.parse(body);
        const added = songIds.map((songId, index) => buildEntry(entryIds[index] ?? '', songId));
        runningOrder = [...runningOrder, ...added];
        return Response.json({ entries: listEntries().slice(-added.length) }, { status: 201 });
      }
      const { entryIds } = orderSchema.parse(body);
      const ordered = entryIds.flatMap((id) => runningOrder.filter((entry) => entry.id === id));
      if (ordered.length !== runningOrder.length) {
        return Response.json({ error: 'reorder-stale' }, { status: 409 });
      }
      runningOrder = ordered;
      return Response.json({ id: SETLIST_ID, entryIds });
    },
  };
}

function setOnline(isOnline: boolean): void {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isOnline);
}

async function settle(milliseconds = 0): Promise<void> {
  await act(() => vi.advanceTimersByTimeAsync(milliseconds));
}

async function openSetlist(server: ReturnType<typeof createSetlistServer>) {
  vi.resetModules();
  vi.stubGlobal('indexedDB', createFakeRecordDatabase('key'));
  const { queryClient } = await import('./query-client.setup');
  const entryQueries = await import('./queries/setlist-entries.queries');
  const { setlistKeys } = await import('./queries/setlists.queries');
  const { stubFetch } = await import('./queries/queries.test-utils');
  const { outbox } = await import('./api.client');
  const { rememberSessionMarker, rememberSessionMember } = await import('./session-marker.adapter');
  rememberSessionMarker();
  rememberSessionMember('member-1');
  stubFetch((request) => server.handle(request));
  const wrapper = ({ children }: { readonly children: ReactNode }): JSX.Element => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(
    () => ({
      list: entryQueries.useSetlistEntries(SETLIST_ID),
      add: entryQueries.useAddSetlistEntries(),
      reorder: entryQueries.useReorderSetlist(),
    }),
    { wrapper },
  );
  void outbox.load();
  await settle();
  const readEntries = () =>
    queryClient.getQueryData<EntriesCache>(setlistKeys.entriesOf(SETLIST_ID))?.entries ?? [];
  return {
    outbox,
    screen: () => result.current,
    entryIds: () => readEntries().map((entry) => entry.id),
    songs: () => readEntries().map((entry) => entry.songId),
  };
}

// @FollowsBlueprint test-query-hook
describe('a song added to a setlist with no network', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    globalThis.fetch = originalFetch;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('can be moved before the server knows it, and arrives at its new place', async () => {
    setOnline(true);
    const server = createSetlistServer();
    const app = await openSetlist(server);
    setOnline(false);

    const append = { songId: 'song-3', temporaryId: crypto.randomUUID() };
    act(() => app.screen().add.mutate({ setlistId: SETLIST_ID, appends: [append] }));
    await settle();
    const [first, second, added] = app.entryIds();
    const entryIds = [added, first, second].map(String);
    act(() => app.screen().reorder.mutate({ setlistId: SETLIST_ID, entryIds }));
    await settle();
    expect(app.songs()).toEqual(['song-3', 'song-1', 'song-2']);
    expect(server.received).toEqual([]);

    setOnline(true);
    app.outbox.resume();
    await settle(1_000);

    expect(server.received).toEqual([
      `POST ${ENTRIES_PATH}/batch`,
      `PUT /api/setlists/${SETLIST_ID}/reorder`,
    ]);
    expect(server.songs()).toEqual(['song-3', 'song-1', 'song-2']);
    expect(app.songs()).toEqual(['song-3', 'song-1', 'song-2']);
    expect(app.outbox.read()).toMatchObject({ waitingCount: 0, refused: [] });
  });
});
