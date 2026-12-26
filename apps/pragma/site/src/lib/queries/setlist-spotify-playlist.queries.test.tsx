// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { ApiError } from '../api.client';
import {
  createIsolatedQueryClient,
  createMutateSlot,
  deferred,
  type FetchStub,
  flushMicrotasks,
  flushTasks,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from './queries.test-utils';
import { useReorderSetlist } from './setlist-entries.queries';
import { useExportSetlistToSpotify } from './setlist-spotify-playlist.queries';
import { setlistKeys } from './setlists.queries';
import { songKeys } from './songs.queries';
import { spotifyKeys } from './spotify.queries';

const SETLIST_ID = '00000000-0000-4000-8000-000000000001';
const VARIABLES = { setlistId: SETLIST_ID, name: 'Concert' };
const SETLIST = { id: SETLIST_ID, name: 'Concert', spotifyPlaylist: null };
const OTHER_SETLIST = { id: 'setlist-2', name: 'Rappel', spotifyPlaylist: null };
const PLAYLIST = {
  id: 'playlist-1',
  accountId: 'account-hugo',
  exportedAt: '2026-12-26T10:00:00.000Z',
};
const SONG = {
  id: 'song-a',
  title: 'Naima',
  spotifyTrackId: null,
  spotifyCheckedAt: null,
  sourceTracks: [],
};
const OTHER_SONG = { ...SONG, id: 'song-b', title: 'So What' };
const ANSWER = {
  id: 'song-a',
  spotifyTrackId: 'track-a',
  spotifyCheckedAt: '2026-12-26T10:00:00.000Z',
  sourceTracks: [],
};
const EXPORTED = { setlist: { ...SETLIST, spotifyPlaylist: PLAYLIST }, songs: [ANSWER] };

interface Mutations {
  readonly exportSetlist: ReturnType<typeof useExportSetlistToSpotify>['mutateAsync'];
  readonly reorder: ReturnType<typeof useReorderSetlist>['mutateAsync'];
}

function Probe({ sink }: { sink: (mutations: Mutations) => void }): null {
  sink({
    exportSetlist: useExportSetlistToSpotify().mutateAsync,
    reorder: useReorderSetlist().mutateAsync,
  });
  return null;
}

const CACHES = [
  [setlistKeys.detail(SETLIST_ID), { setlist: SETLIST }],
  [setlistKeys.list(), { setlists: [SETLIST, OTHER_SETLIST] }],
  [setlistKeys.bySessionId('session-1'), { setlists: [SETLIST] }],
  [songKeys.list(), { songs: [SONG, OTHER_SONG] }],
  [songKeys.byId('song-a'), { song: SONG }],
  [songKeys.byId('song-b'), { song: OTHER_SONG }],
] as const;

const cleanups: (() => void)[] = [];

function mountMutations(answer: (request: Request) => Promise<Response>, hasCaches = true) {
  const queryClient = createIsolatedQueryClient();
  if (hasCaches) for (const [key, data] of CACHES) queryClient.setQueryData(key, data);
  const stub: FetchStub = stubFetch(answer);
  const slot = createMutateSlot<Mutations>();
  const tree = mountWithClient(queryClient, <Probe sink={slot.sink} />);
  cleanups.push(tree.unmount, stub.restore);
  return { queryClient, stub, mutations: slot.read() };
}

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

// @FollowsBlueprint test-query-hook
describe('useExportSetlistToSpotify', () => {
  it('sends the name the member sees, then shows the playlist and the answers of Spotify', async () => {
    const { queryClient, stub, mutations } = mountMutations(async () => jsonResponse(EXPORTED));
    await mutations.exportSetlist(VARIABLES);
    expect(stub.calls[0]?.method).toBe('PUT');
    expect(stub.calls[0]?.url).toContain(`/api/setlists/${SETLIST_ID}/spotify-playlist`);
    expect(await stub.calls[0]?.clone().json()).toStrictEqual({ name: 'Concert' });

    const answeredSong = { ...SONG, ...ANSWER };
    const shown = CACHES.map(([key]) => queryClient.getQueryData(key));
    expect(shown).toStrictEqual([
      { setlist: EXPORTED.setlist },
      { setlists: [EXPORTED.setlist, OTHER_SETLIST] },
      { setlists: [EXPORTED.setlist] },
      { songs: [answeredSong, OTHER_SONG] },
      { song: answeredSong },
      { song: OTHER_SONG },
    ]);
  });

  it('invents no list the phone never read', async () => {
    const { queryClient, mutations } = mountMutations(async () => jsonResponse(EXPORTED), false);
    await mutations.exportSetlist(VARIABLES);
    expect(queryClient.getQueryData(setlistKeys.list())).toBeUndefined();
    expect(queryClient.getQueryData(songKeys.list())).toBeUndefined();
  });

  it('touches no setlist or song after a refusal, and asks for the connection again', async () => {
    const { queryClient, mutations } = mountMutations(async () =>
      jsonResponse({ error: 'spotify-connection-expired' }, 409),
    );
    queryClient.setQueryData(spotifyKeys.connection(), { status: 'connected' });
    const refusal: unknown = await mutations
      .exportSetlist(VARIABLES)
      .catch((error: unknown) => error);
    expect(refusal).toBeInstanceOf(ApiError);
    expect(refusal).toMatchObject({
      status: 409,
      message: 'spotify-playlist 409',
      body: { error: 'spotify-connection-expired' },
    });
    for (const [key, data] of CACHES) {
      expect(queryClient.getQueryData(key)).toBe(data);
      expect(queryClient.getQueryState(key)?.isInvalidated).toBe(false);
    }
    expect(queryClient.getQueryState(spotifyKeys.connection())?.isInvalidated).toBe(true);
  });

  it('waits for the reorder sent just before, so the playlist takes the new order', async () => {
    const reordered = deferred<Response>();
    const { stub, mutations } = mountMutations(async (request) =>
      request.url.endsWith('/reorder') ? await reordered.promise : jsonResponse(EXPORTED),
    );
    const reordering = mutations.reorder({ setlistId: SETLIST_ID, entryIds: ['b', 'a'] });
    const exporting = mutations.exportSetlist(VARIABLES);
    await flushTasks();
    const pathsWhileReordering = stub.calls.map(({ url }) => url.split('/').at(-1));
    expect(pathsWhileReordering).toEqual(['reorder']);
    reordered.resolve(jsonResponse({ ok: true }));
    await Promise.all([reordering, exporting]);
    await flushMicrotasks();
    expect(stub.calls.map(({ url }) => url.split('/').at(-1))).toEqual([
      'reorder',
      'spotify-playlist',
    ]);
  });
});
