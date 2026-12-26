// @vitest-environment jsdom
import { failureNoticeOf } from '../../lib/failure-notice.store';
import { onlineManager, type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { i18next } from '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushTasks,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { setlistKeys } from '../../lib/queries/setlists.queries';
import { useOrderPracticeSongs, usePracticeSongs } from './practice-songs.hook';

function buildSong(id: string, title: string) {
  return {
    id,
    title,
    sourceTracks: [],
    artist: 'John Coltrane',
    status: 'rehearsed' as const,
    deezerAlbumId: null,
    charts: [],
  };
}

const PRACTICE = { id: 'practice-1', kind: 'practice', date: '2026-05-04', venue: 'Studio' };
const OWN_SETLIST = { id: 'own', songIds: ['s1'], sessionIds: [PRACTICE.id] };
const SONGS = [buildSong('s1', 'Naima'), buildSong('s2', 'Blue Train')];
const OWN_ENTRIES = [
  { id: 'e2', songId: 's2', position: 1 },
  { id: 'e1', songId: 's1', position: 0 },
  { id: 'e3', songId: 'deleted', position: 2 },
];
const NOTHING_CHOSEN = { entriesBySetlistId: {}, songIds: [] };
const START_ADDRESS = `/sessions/${PRACTICE.id}`;

function buildWrapper(queryClient: QueryClient) {
  return function PageAround({ children }: { readonly children: ReactNode }): JSX.Element {
    return (
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[START_ADDRESS]}>{children}</MemoryRouter>
      </QueryClientProvider>
    );
  };
}

function useOrderAndAddress(
  practiceSetlists: Parameters<typeof useOrderPracticeSongs>[1],
  practiceSongs: Parameters<typeof useOrderPracticeSongs>[2],
) {
  const { pathname, search } = useLocation();
  return {
    ...useOrderPracticeSongs(PRACTICE, practiceSetlists, practiceSongs),
    address: `${pathname}${search}`,
  };
}

const openStubs: FetchStub[] = [];

function stubServer(handler: Parameters<typeof stubFetch>[0]): FetchStub {
  const stub = stubFetch(handler);
  openStubs.push(stub);
  return stub;
}

function listWrites({ calls }: FetchStub): string[] {
  return calls
    .filter((request) => request.method !== 'GET')
    .map((request) => `${request.method} ${new URL(request.url).pathname}`);
}

beforeEach(async () => {
  await i18next.changeLanguage('en');
});

afterEach(() => {
  cleanup();
  onlineManager.setOnline(true);
  for (const stub of openStubs.splice(0)) stub.restore();
});

// @FollowsBlueprint test-query-hook
describe('usePracticeSongs', () => {
  it('lists the songs of the practice in setlist order, without one the band deleted', () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(setlistKeys.entriesOf('own'), { entries: OWN_ENTRIES });
    stubServer(() => new Promise(() => undefined));
    const { result, rerender } = renderHook(
      ({ songs }) => usePracticeSongs(true, [OWN_SETLIST], songs),
      { wrapper: buildWrapper(queryClient), initialProps: { songs: SONGS } },
    );
    expect(result.current).toEqual({
      entriesBySetlistId: { own: OWN_ENTRIES },
      outcome: 'read',
      songsById: { s1: SONGS[0], s2: SONGS[1] },
      songIds: ['s1', 's2', 'deleted'],
      songs: SONGS,
    });

    const renamed = [buildSong('s1', 'Naima (live)')];
    rerender({ songs: renamed });
    expect(result.current.songs).toEqual(renamed);
  });

  it('says that the songs of a setlist were not read, rather than that it has none', () => {
    onlineManager.setOnline(false);
    const { result } = renderHook(() => usePracticeSongs(true, [OWN_SETLIST], SONGS), {
      wrapper: buildWrapper(createIsolatedQueryClient()),
    });
    expect(result.current).toMatchObject({ outcome: 'unread', songIds: [] });
  });

  it('reads the songs of no setlist when the session is a concert', async () => {
    const stub = stubServer(() => new Promise(() => undefined));
    const { result } = renderHook(() => usePracticeSongs(false, [OWN_SETLIST], SONGS), {
      wrapper: buildWrapper(createIsolatedQueryClient()),
    });
    await flushTasks();
    expect(stub.calls).toEqual([]);
    expect(result.current).toMatchObject({ outcome: 'read', songIds: [], songs: [] });
  });
});

describe('useOrderPracticeSongs', () => {
  it('saves the songs of a shared setlist in one of the practice, then opens its order', async () => {
    const stub = stubServer(async () => jsonResponse({}, 201));
    const shared = { id: 'shared', songIds: ['s1'], sessionIds: [PRACTICE.id, 'concert-1'] };
    const { result } = renderHook(
      () =>
        useOrderAndAddress([shared], {
          entriesBySetlistId: { shared: [{ id: 'e1', songId: 's1', position: 0 }] },
          songIds: ['s1'],
        }),
      { wrapper: buildWrapper(createIsolatedQueryClient()) },
    );
    expect(result.current).toMatchObject({ isPending: false });

    act(() => result.current.order());
    await flushTasks();

    const creation: unknown = await stub.calls[0]?.clone().json();
    expect(creation).toMatchObject({
      name: expect.stringMatching(/^Practice · .+ · Studio$/),
      sessionId: PRACTICE.id,
    });
    const createdId = String(Reflect.get(Object(creation), 'id'));
    expect(listWrites(stub)).toEqual([
      'POST /api/setlists',
      `POST /api/setlists/${createdId}/entries/batch`,
      `DELETE /api/setlists/shared/sessions/${PRACTICE.id}`,
    ]);
    expect(result.current.address).toBe(
      `/setlists/${createdId}/order?back=%2Fsessions%2F${PRACTICE.id}`,
    );
  });

  it('stays on the practice when it has no setlist and no song to order', async () => {
    const stub = stubServer(async () => jsonResponse({}, 201));
    const { result } = renderHook(() => useOrderAndAddress([], NOTHING_CHOSEN), {
      wrapper: buildWrapper(createIsolatedQueryClient()),
    });
    act(() => result.current.order());
    await flushTasks();
    expect(listWrites(stub)).toEqual([]);
    expect(result.current.address).toBe(START_ADDRESS);
  });

  it('stays on the practice, and has the notice tell, when the server refuses the songs', async () => {
    stubServer(async () => jsonResponse({ error: 'not-found' }, 404));
    const queryClient = createIsolatedQueryClient();
    const notice = failureNoticeOf(queryClient);
    const { result } = renderHook(
      () => useOrderAndAddress([OWN_SETLIST], { ...NOTHING_CHOSEN, songIds: ['s1'] }),
      { wrapper: buildWrapper(queryClient) },
    );
    act(() => result.current.order());
    await flushTasks();
    expect(notice.readFailedChange()).toBe('common.writeFailed');
    expect(result.current.address).toBe(START_ADDRESS);
  });
});
