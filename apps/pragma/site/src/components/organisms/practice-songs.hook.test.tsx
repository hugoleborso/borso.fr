// @vitest-environment jsdom
import { failureNoticeOf, readToldRefusals } from '../../lib/failure-notice.store';
import type { QueryClient } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { i18next } from '../../i18n/i18n.setup';
import { bandListKey } from '../../lib/band/band-lists.core';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import {
  listWrites,
  stubBand,
  whenBandIsRead,
  whenBandStarted,
} from '../../lib/band/band-start.test-utils';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { indexRows } from '../../lib/found-row.utils';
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
  { id: 'e1', setlistId: 'own', songId: 's1', position: 0 },
  { id: 'e2', setlistId: 'own', songId: 's2', position: 1 },
  { id: 'e3', setlistId: 'own', songId: 'deleted', position: 2 },
];
const NOTHING_CHOSEN = { entriesBySetlistId: {}, songIds: [], songsById: indexRows(SONGS) };
const START_ADDRESS = `/sessions/${PRACTICE.id}`;

function buildWrapper(queryClient: QueryClient) {
  return function PageAround({ children }: { readonly children: ReactNode }): JSX.Element {
    return (
      <BandProvider isSendingChanges client={queryClient}>
        <MemoryRouter initialEntries={[START_ADDRESS]}>{children}</MemoryRouter>
      </BandProvider>
    );
  };
}

function useOrderAndAddress(
  practiceSetlists: Parameters<typeof useOrderPracticeSongs>[1],
  practiceSongs: Parameters<typeof useOrderPracticeSongs>[2],
  practice = PRACTICE,
) {
  const { pathname, search } = useLocation();
  return {
    ...useOrderPracticeSongs(practice, practiceSetlists, practiceSongs),
    address: `${pathname}${search}`,
  };
}

const LISTS = {
  '/api/setlists': {
    setlists: [
      {
        id: 'shared',
        name: 'Gala',
        status: 'locked',
        sessionIds: [PRACTICE.id, 'concert-1'],
        sessionPlaces: [{ sessionId: PRACTICE.id, position: 0 }],
      },
    ],
  },
  '/api/setlists/entries': { entries: OWN_ENTRIES },
};

const openStubs: FetchStub[] = [];

function keepOpen(stub: FetchStub): FetchStub {
  openStubs.push(stub);
  return stub;
}

beforeEach(async () => {
  await i18next.changeLanguage('en');
});

afterEach(() => {
  cleanup();
  for (const stub of openStubs.splice(0)) stub.restore();
});

// @FollowsBlueprint test-query-hook
describe('usePracticeSongs', () => {
  it('lists the songs of the practice in setlist order, without one the band deleted', async () => {
    const queryClient = createIsolatedQueryClient();
    keepOpen(stubBand(LISTS));
    const { result, rerender } = renderHook(
      ({ songs }) => usePracticeSongs(true, [OWN_SETLIST], songs),
      { wrapper: buildWrapper(queryClient), initialProps: { songs: SONGS } },
    );
    await whenBandIsRead(queryClient);
    expect(result.current).toMatchObject({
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

  it('says that the songs of a setlist were not read, rather than that it has none', async () => {
    keepOpen(stubFetch(async () => jsonResponse({ error: 'refused' }, 403)));
    const queryClient = createIsolatedQueryClient();
    const { result } = renderHook(() => usePracticeSongs(true, [OWN_SETLIST], SONGS), {
      wrapper: buildWrapper(queryClient),
    });
    await whenBandStarted();
    await waitFor(() => expect(result.current.outcome).toBe('unread'));
    expect(result.current.songIds).toEqual([]);
  });

  it('counts as unread the songs of a setlist the phone does not hold, and as read those of one it does', async () => {
    const queryClient = createIsolatedQueryClient();
    keepOpen(stubBand(LISTS));
    const { result, rerender } = renderHook(
      ({ setlists }) => usePracticeSongs(true, setlists, SONGS),
      {
        wrapper: buildWrapper(queryClient),
        initialProps: { setlists: [{ id: 'own' }, { id: 'shared' }] },
      },
    );
    await whenBandIsRead(queryClient);
    const onlyOfOwn = { etag: null, rows: OWN_ENTRIES, onlyOf: ['own'] };
    act(() => void queryClient.setQueryData(bandListKey('setlistEntries'), onlyOfOwn));
    await waitFor(() => expect(result.current.outcome).toBe('unread'));
    rerender({ setlists: [{ id: 'own' }] });
    expect(result.current.outcome).toBe('read');
  });

  it('has no song when the session is a concert', async () => {
    const queryClient = createIsolatedQueryClient();
    keepOpen(stubBand(LISTS));
    const { result } = renderHook(() => usePracticeSongs(false, [OWN_SETLIST], SONGS), {
      wrapper: buildWrapper(queryClient),
    });
    await whenBandIsRead(queryClient);
    expect(result.current).toMatchObject({ outcome: 'read' });
  });
});

async function createEmptyAnswer(): Promise<Response> {
  return jsonResponse({}, 201);
}

async function neverAnswers(): Promise<Response> {
  return await new Promise(() => undefined);
}

async function refuseAsMissing(): Promise<Response> {
  return jsonResponse({ error: 'not-found' }, 404);
}

function readSaveStatuses(queryClient: QueryClient): string[] {
  return queryClient
    .getMutationCache()
    .getAll()
    .map(({ state }) => state.status);
}

async function openPractice(
  answerWrite: () => Promise<Response>,
  setlists: Parameters<typeof useOrderAndAddress>[0],
  songs: Parameters<typeof useOrderAndAddress>[1],
) {
  const stub = keepOpen(stubBand(LISTS, answerWrite));
  const queryClient = createIsolatedQueryClient();
  failureNoticeOf(queryClient);
  const { result, rerender } = renderHook(
    ({ practice }) => useOrderAndAddress(setlists, songs, practice),
    { wrapper: buildWrapper(queryClient), initialProps: { practice: PRACTICE } },
  );
  await whenBandIsRead(queryClient);
  const whenSaveEnded = async (): Promise<void> => {
    await waitFor(() => expect(readSaveStatuses(queryClient)).toEqual(['success']));
    await act(async () => await Promise.resolve());
  };
  return { result, rerender, stub, whenSaveEnded };
}

describe('useOrderPracticeSongs', () => {
  it('saves the songs of a shared setlist in one of the practice, then opens its order', async () => {
    const shared = { id: 'shared', songIds: ['s1'], sessionIds: [PRACTICE.id, 'concert-1'] };
    const { result, stub } = await openPractice(async () => jsonResponse({}, 201), [shared], {
      entriesBySetlistId: { shared: [{ id: 'e1', songId: 's1', position: 0 }] },
      songIds: ['s1', 'deleted'],
      songsById: indexRows(SONGS),
    });
    expect(result.current).toMatchObject({ isPending: false });

    act(() => result.current.order());
    await waitFor(() => expect(listWrites(stub)).toHaveLength(3));

    const creation: unknown = await stub.calls
      .find(({ method }) => method === 'POST')
      ?.clone()
      .json();
    expect(creation).toMatchObject({
      name: expect.stringMatching(/^Practice · .+ · Studio$/),
      sessionId: PRACTICE.id,
    });
    const batch: unknown = await stub.calls
      .find(({ url }) => url.endsWith('/entries/batch'))
      ?.clone()
      .json();
    expect(batch).toMatchObject({ songIds: ['s1'] });
    const createdId = String(Reflect.get(Object(creation), 'id'));
    expect(listWrites(stub)).toEqual([
      'POST /api/setlists',
      `POST /api/setlists/${createdId}/entries/batch`,
      `DELETE /api/setlists/shared/sessions/${PRACTICE.id}`,
    ]);
    await waitFor(() =>
      expect(result.current.address).toBe(
        `/setlists/${createdId}/order?back=%2Fsessions%2F${PRACTICE.id}`,
      ),
    );
  });

  it('stays on the practice when it has no setlist and no song to order', async () => {
    const { result, stub, whenSaveEnded } = await openPractice(
      createEmptyAnswer,
      [],
      NOTHING_CHOSEN,
    );
    act(() => result.current.order());
    await whenSaveEnded();
    expect(listWrites(stub)).toEqual([]);
    expect(result.current.address).toBe(START_ADDRESS);
  });

  it('waits for the songs of its own practice, never for those of the one left', async () => {
    const { result, rerender } = await openPractice(neverAnswers, [], {
      ...NOTHING_CHOSEN,
      songIds: ['s1'],
    });
    act(() => result.current.order());
    await waitFor(() => expect(result.current.isPending).toBe(true));

    rerender({ practice: { ...PRACTICE, id: 'practice-2' } });
    expect(result.current.isPending).toBe(false);
  });

  it('stays on the practice, and has the notice tell, when the server refuses the songs', async () => {
    const { result } = await openPractice(refuseAsMissing, [OWN_SETLIST], {
      ...NOTHING_CHOSEN,
      songIds: ['s1'],
    });
    act(() => result.current.order());
    await waitFor(() => expect(readToldRefusals()).toHaveLength(1));
    expect(result.current.address).toBe(START_ADDRESS);
  });
});
