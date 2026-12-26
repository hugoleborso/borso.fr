// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { mergeOrder } from '@domain/setlist-order.core';
import { createFakeRecordDatabase } from './fake-record-database.test-utils';

const SETLIST_ID = '00000000-0000-4000-8000-000000000001';
const ENTRIES_PATH = `/api/setlists/${SETLIST_ID}/entries`;

const batchSchema = z.object({ songIds: z.array(z.string()), entryIds: z.array(z.string()) });
const orderSchema = z.object({ entryIds: z.array(z.string()) });

function buildEntry(id: string, songId: string) {
  const settings = { energy: null, keyOverride: null, capo: null, notes: '', lineupOverride: null };
  return { id, setlistId: SETLIST_ID, songId, position: 0, ...settings };
}

function createSetlistServer(lists: Readonly<Record<string, object>>) {
  let runningOrder = [buildEntry('first', 'song-1'), buildEntry('second', 'song-2')];
  const listEntries = () => runningOrder.map((entry, position) => ({ ...entry, position }));
  const received: string[] = [];
  return {
    received,
    songs: () => runningOrder.map((entry) => entry.songId),
    addAfter: (followedId: string, id: string, songId: string) => {
      const slot = runningOrder.findIndex((entry) => entry.id === followedId) + 1;
      runningOrder = runningOrder.toSpliced(slot, 0, buildEntry(id, songId));
    },
    handle: async (request: Request): Promise<Response> => {
      const { pathname } = new URL(request.url);
      if (request.method === 'GET') {
        const isEntries = pathname === '/api/setlists/entries';
        return Response.json(isEntries ? { entries: listEntries() } : (lists[pathname] ?? {}));
      }
      received.push(`${request.method} ${pathname}`);
      const body: unknown = await request.json();
      if (pathname === `${ENTRIES_PATH}/batch`) {
        const { songIds, entryIds } = batchSchema.parse(body);
        const added = songIds.map((songId, index) => buildEntry(entryIds[index] ?? '', songId));
        runningOrder = [...runningOrder, ...added];
        return Response.json({ entries: listEntries().slice(-added.length) }, { status: 201 });
      }
      const { entryIds } = orderSchema.parse(body);
      const orderedIds = mergeOrder(
        runningOrder.map((entry) => entry.id),
        entryIds,
      );
      runningOrder = orderedIds.flatMap((id) => runningOrder.filter((entry) => entry.id === id));
      return Response.json({ id: SETLIST_ID, entryIds: orderedIds });
    },
  };
}

function setOnline(isOnline: boolean): void {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isOnline);
}

async function settle(milliseconds = 0): Promise<void> {
  await act(() => vi.advanceTimersByTimeAsync(milliseconds));
}

async function openSetlist() {
  vi.resetModules();
  vi.stubGlobal('indexedDB', createFakeRecordDatabase('key'));
  const { queryClient } = await import('./query-client.setup');
  const entryQueries = await import('./queries/setlist-entries.queries');
  const { stubFetch } = await import('./queries/queries.test-utils');
  const { BandProvider } = await import('./band/band-provider.test-utils');
  const { EMPTY_BAND_ANSWERS } = await import('./band/fake-band-server.test-utils');
  const { readBand } = await import('./band/band.setup');
  const server = createSetlistServer(EMPTY_BAND_ANSWERS);
  let isCut = false;
  stubFetch(async (request) => {
    if (isCut) throw new TypeError('Failed to fetch');
    return await server.handle(request);
  });
  const { result } = renderHook(
    () => ({
      list: entryQueries.useSetlistEntries(SETLIST_ID),
      add: entryQueries.useAddSetlistEntries(),
      reorder: entryQueries.useReorderSetlist(),
    }),
    {
      wrapper: ({ children }: { readonly children: ReactNode }): JSX.Element => (
        <BandProvider isSendingChanges client={queryClient}>
          {children}
        </BandProvider>
      ),
    },
  );
  await settle(100);
  const readEntries = () => result.current.list.data?.entries ?? [];
  return {
    server,
    cutNetwork: () => {
      isCut = true;
      setOnline(false);
    },
    bringNetworkBack: () => {
      isCut = false;
      setOnline(true);
      window.dispatchEvent(new Event('online'));
    },
    screen: () => result.current,
    refusals: () => readBand().refusals.listOf('member-1'),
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
    const app = await openSetlist();
    app.cutNetwork();
    act(() =>
      app.screen().add.mutate({ id: 'batch-1', setlistId: SETLIST_ID, songIds: ['song-3'] }),
    );
    await settle();
    const [first, second, added] = app.entryIds();
    const entryIds = [added, first, second].map(String);
    act(() => app.screen().reorder.mutate({ setlistId: SETLIST_ID, entryIds }));
    await settle();
    expect(app.songs()).toEqual(['song-3', 'song-1', 'song-2']);
    expect(app.server.received).toEqual([]);

    app.bringNetworkBack();
    await settle(1_000);

    expect(app.server.received).toEqual([
      `POST ${ENTRIES_PATH}/batch`,
      `PUT /api/setlists/${SETLIST_ID}/reorder`,
    ]);
    expect(app.server.songs()).toEqual(['song-3', 'song-1', 'song-2']);
    expect(app.songs()).toEqual(['song-3', 'song-1', 'song-2']);
    expect(app.refusals()).toEqual([]);
  });

  it('keeps the order made meanwhile, and the song another member added after the one it followed', async () => {
    const app = await openSetlist();
    app.cutNetwork();
    act(() =>
      app.screen().reorder.mutate({ setlistId: SETLIST_ID, entryIds: ['second', 'first'] }),
    );
    await settle();
    app.server.addAfter('first', 'elsewhere', 'song-9');

    app.bringNetworkBack();
    await settle(1_000);

    expect(app.server.songs()).toEqual(['song-2', 'song-1', 'song-9']);
    expect(app.songs()).toEqual(['song-2', 'song-1', 'song-9']);
    expect(app.refusals()).toEqual([]);
  });
});
