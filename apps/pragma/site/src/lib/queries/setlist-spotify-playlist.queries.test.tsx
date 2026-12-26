// @vitest-environment jsdom
import type { QueryClient } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api.client';
import { bandListKey, type KeptList } from '../band/band-lists.core';
import { BandProvider } from '../band/band-provider.test-utils';
import { seedBandList, whenBandIsRead, whenBandStarted } from '../band/band-start.test-utils';
import { stopBand } from '../band/band.setup';
import { BandStoppedError } from '../band/change-waiter.utils';
import { EMPTY_BAND_ANSWERS } from '../band/fake-band-server.test-utils';
import { NetworkDropError } from '../read-batch.core';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  flushTasks,
  jsonResponse,
  stubFetch,
} from './queries.test-utils';
import { useReorderSetlist } from './setlist-entries.queries';
import { useExportSetlistToSpotify } from './setlist-spotify-playlist.queries';
import { useRenameSetlist } from './setlists.queries';

const SETLIST_ID = '00000000-0000-4000-8000-000000000001';
const VARIABLES = { setlistId: SETLIST_ID, untitledName: 'Untitled setlist' };
const PLAIN = { status: 'locked', songIds: [], sessionIds: [], sessionPlaces: [] };
const SETLIST = { ...PLAIN, id: SETLIST_ID, name: 'Concert', spotifyPlaylist: null };
const OTHER_SETLIST = { ...SETLIST, id: 'setlist-2', name: 'Rappel' };
const PLAYLIST = {
  id: 'playlist-1',
  accountId: 'account-hugo',
  exportedAt: '2026-12-26T10:00:00.000Z',
};
const SONG = { id: 'song-a', title: 'Naima', spotifyTrackId: null, spotifyCheckedAt: null };
const OTHER_SONG = { ...SONG, id: 'song-b', title: 'So What' };
const ANSWER = {
  id: 'song-a',
  spotifyTrackId: 'track-a',
  spotifyCheckedAt: '2026-12-26T10:00:00.000Z',
};
const EXPORTED = {
  setlist: { id: SETLIST_ID, name: 'Concert', status: null, spotifyPlaylist: PLAYLIST },
  songs: [ANSWER, { ...ANSWER, id: 'song-the-phone-lacks' }],
};
const ENTRIES = ['a', 'b'].map((id, position) => ({
  id,
  setlistId: SETLIST_ID,
  songId: `song-${id}`,
  position,
}));
const LISTS: Readonly<Record<string, object>> = {
  ...EMPTY_BAND_ANSWERS,
  '/api/setlists': { setlists: [SETLIST, OTHER_SETLIST] },
  '/api/setlists/entries': { entries: ENTRIES },
  '/api/songs': { songs: [SONG, OTHER_SONG] },
};

const installedStubs: FetchStub[] = [];

async function openSetlist(
  answerWrite: (request: Request) => Promise<Response>,
  whenOpened: (client: QueryClient) => Promise<void> = whenBandIsRead,
) {
  const queryClient = createIsolatedQueryClient();
  queryClient.setDefaultOptions({ mutations: { networkMode: 'always' } });
  const stub = stubFetch(async (request) => {
    if (request.method !== 'GET') return await answerWrite(request);
    if (whenOpened === whenBandStarted) return await new Promise<never>(() => undefined);
    return jsonResponse(LISTS[new URL(request.url).pathname]);
  });
  installedStubs.push(stub);
  const Around = ({ children }: { readonly children: ReactNode }): JSX.Element => (
    <BandProvider isSendingChanges client={queryClient}>
      {children}
    </BandProvider>
  );
  const { result } = renderHook(
    () => ({
      exportSetlist: useExportSetlistToSpotify().mutateAsync,
      reorder: useReorderSetlist().mutateAsync,
      rename: useRenameSetlist().mutateAsync,
    }),
    { wrapper: Around },
  );
  await whenOpened(queryClient);
  const readRows = (name: 'setlists' | 'songs') =>
    queryClient.getQueryData<KeptList<unknown>>(bandListKey(name))?.rows;
  const listWrites = (): readonly string[] =>
    stub.calls
      .filter(({ method }) => method !== 'GET')
      .map(({ url }) => url.split('/').at(-1) ?? '');
  return { queryClient, stub, readRows, listWrites, mutations: result.current };
}

function setNetwork(isOnline: boolean): void {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isOnline);
  act(() => {
    globalThis.dispatchEvent(new Event(isOnline ? 'online' : 'offline'));
  });
}

async function readFailure(sending: Promise<unknown>): Promise<unknown> {
  return await sending.then(
    () => null,
    (error: unknown) => error,
  );
}

afterEach(() => {
  setNetwork(true);
  cleanup();
  for (const stub of installedStubs.splice(0)) stub.restore();
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-query-hook
describe('useExportSetlistToSpotify', () => {
  it('sends the name the member sees, then shows the playlist and the answers of Spotify', async () => {
    const { readRows, stub, mutations } = await openSetlist(async () => jsonResponse(EXPORTED));
    await act(() => mutations.exportSetlist(VARIABLES));
    const sent = stub.calls.find(({ method }) => method === 'PUT');
    expect(sent?.url).toContain(`/api/setlists/${SETLIST_ID}/spotify-playlist`);
    expect(await sent?.clone().json()).toStrictEqual({ name: 'Concert' });
    expect(readRows('setlists')).toStrictEqual([
      { ...SETLIST, spotifyPlaylist: PLAYLIST },
      OTHER_SETLIST,
    ]);
    expect(readRows('songs')).toStrictEqual([{ ...SONG, ...ANSWER }, OTHER_SONG]);
  });

  it('invents no list the phone never read', async () => {
    const { readRows, mutations } = await openSetlist(
      async () => jsonResponse(EXPORTED),
      whenBandStarted,
    );
    await act(() => mutations.exportSetlist(VARIABLES));
    expect(readRows('setlists')).toBeUndefined();
    expect(readRows('songs')).toBeUndefined();
  });

  it('touches no setlist or song after a refusal, and asks for the connection again', async () => {
    const { queryClient, readRows, stub, mutations } = await openSetlist(async () =>
      jsonResponse({ error: 'spotify-connection-expired' }, 409),
    );
    const before = [readRows('setlists'), readRows('songs')];
    const readsBefore = stub.calls.length;
    const refusal = await act(() => readFailure(mutations.exportSetlist(VARIABLES)));
    expect(refusal).toBeInstanceOf(ApiError);
    expect(refusal).toMatchObject({
      status: 409,
      message: 'spotify-playlist 409',
      body: { error: 'spotify-connection-expired' },
    });
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    const readAfter = stub.calls.slice(readsBefore).filter(({ method }) => method === 'GET');
    expect(readAfter.map(({ url }) => new URL(url).pathname)).toEqual(['/api/spotify/connection']);
    expect([readRows('setlists'), readRows('songs')]).toEqual(before);
  });

  it('waits for the reorder sent just before, so the playlist takes the new order', async () => {
    const reordered = deferred<Response>();
    const { listWrites, mutations } = await openSetlist(async (request) =>
      request.url.endsWith('/reorder') ? await reordered.promise : jsonResponse(EXPORTED),
    );
    const reordering = mutations.reorder({ setlistId: SETLIST_ID, entryIds: ['b', 'a'] });
    const exporting = mutations.exportSetlist(VARIABLES);
    await flushTasks();
    expect(listWrites()).toEqual(['reorder']);
    reordered.resolve(jsonResponse({ ok: true }));
    await act(() => Promise.all([reordering, exporting]));
    expect(listWrites()).toEqual(['reorder', 'spotify-playlist']);
  });

  it('leaves after a reorder the server refused, as after one it took', async () => {
    const { listWrites, mutations } = await openSetlist(async (request) =>
      request.url.endsWith('/reorder')
        ? jsonResponse({ error: 'setlist-not-found' }, 404)
        : jsonResponse(EXPORTED),
    );
    const reordering = readFailure(
      mutations.reorder({ setlistId: SETLIST_ID, entryIds: ['b', 'a'] }),
    );
    await act(() => mutations.exportSetlist(VARIABLES));
    expect(await reordering).toMatchObject({ status: 404 });
    expect(listWrites()).toEqual(['reorder', 'spotify-playlist']);
  });

  it.each([
    { outcome: 'took', status: 200, sent: 'Rappel du soir' },
    { outcome: 'refused', status: 400, sent: 'Concert' },
  ])('gives the playlist the name left by a rename the server $outcome', async (rename) => {
    const { stub, mutations } = await openSetlist(async (request) =>
      request.url.endsWith('/spotify-playlist')
        ? jsonResponse(EXPORTED)
        : jsonResponse({ setlist: { ...SETLIST, name: 'Rappel du soir' } }, rename.status),
    );
    const renaming = readFailure(
      mutations.rename({ setlistId: SETLIST_ID, name: 'Rappel du soir' }),
    );
    await act(() => mutations.exportSetlist(VARIABLES));
    await renaming;
    const sent = stub.calls.find(({ url }) => url.endsWith('/spotify-playlist'));
    expect(await sent?.clone().json()).toStrictEqual({ name: rename.sent });
  });

  it('gives the playlist the name shown for a setlist with none', async () => {
    const { stub, mutations } = await openSetlist(async (request) =>
      request.url.endsWith('/spotify-playlist')
        ? jsonResponse(EXPORTED)
        : jsonResponse({ setlist: { ...SETLIST, name: '' } }),
    );
    void mutations.rename({ setlistId: SETLIST_ID, name: '' });
    await act(() => mutations.exportSetlist(VARIABLES));
    const sent = stub.calls.find(({ url }) => url.endsWith('/spotify-playlist'));
    expect(await sent?.clone().json()).toStrictEqual({ name: 'Untitled setlist' });
  });

  it('says it needs the network, and sends nothing, when the change before it is cut', async () => {
    const { listWrites, mutations } = await openSetlist(() =>
      Promise.reject(new TypeError('Failed to fetch')),
    );
    void readFailure(mutations.reorder({ setlistId: SETLIST_ID, entryIds: ['b', 'a'] }));
    const failure = await act(() => readFailure(mutations.exportSetlist(VARIABLES)));
    expect(failure).toBeInstanceOf(NetworkDropError);
    expect(new Set(listWrites())).toEqual(new Set(['reorder']));
  });

  it('says it needs the network when the phone goes offline while a change is on its way', async () => {
    const { listWrites, mutations } = await openSetlist(() => new Promise<never>(() => undefined));
    void readFailure(mutations.reorder({ setlistId: SETLIST_ID, entryIds: ['b', 'a'] }));
    const exporting = readFailure(mutations.exportSetlist(VARIABLES));
    await flushTasks();
    setNetwork(false);
    expect(await exporting).toBeInstanceOf(NetworkDropError);
    expect(await readFailure(mutations.exportSetlist(VARIABLES))).toBeInstanceOf(NetworkDropError);
    expect(listWrites()).toEqual(['reorder']);
  });

  it('is not sent once the session ended while a change was on its way', async () => {
    const { listWrites, mutations } = await openSetlist(() => new Promise<never>(() => undefined));
    void readFailure(mutations.reorder({ setlistId: SETLIST_ID, entryIds: ['b', 'a'] }));
    const exporting = readFailure(mutations.exportSetlist(VARIABLES));
    await flushTasks();
    act(() => stopBand());
    expect(await exporting).toBeInstanceOf(BandStoppedError);
    expect(listWrites()).toEqual(['reorder']);
  });

  it('shows the playlist another member made, once the list is read again', async () => {
    const { queryClient, readRows } = await openSetlist(async () => jsonResponse({}));
    act(() => seedBandList(queryClient, 'setlists', [{ ...SETLIST, spotifyPlaylist: PLAYLIST }]));
    expect(readRows('setlists')).toMatchObject([{ spotifyPlaylist: PLAYLIST }]);
  });
});
