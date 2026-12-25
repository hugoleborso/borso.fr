// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { outbox } from '../api.client';
import { buildKeptChange } from '../outbox.test-utils';
import { selectInvalidationFilters } from '../live-invalidation.core';
import {
  songKeys,
  songsListQueryOptions,
  useCreateSong,
  useDeleteSong,
  useUpdateSong,
} from './songs.queries';
import {
  createIsolatedQueryClient,
  createMutateSlot,
  deferred,
  flushMicrotasks,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from './queries.test-utils';

interface OptimisticListShape {
  songs: { id: string; title: string; spotifyTrackId?: string | null }[];
}

interface ProbeProps<Mutate> {
  sink: (mutate: Mutate) => void;
}

function ProbeCreate({ sink }: ProbeProps<ReturnType<typeof useCreateSong>['mutateAsync']>): null {
  const mutation = useCreateSong();
  sink(mutation.mutateAsync);
  return null;
}

function ProbeUpdate({ sink }: ProbeProps<ReturnType<typeof useUpdateSong>['mutateAsync']>): null {
  const mutation = useUpdateSong();
  sink(mutation.mutateAsync);
  return null;
}

function ProbeDelete({ sink }: ProbeProps<ReturnType<typeof useDeleteSong>['mutateAsync']>): null {
  const mutation = useDeleteSong();
  sink(mutation.mutateAsync);
  return null;
}

const SEED_LIST = {
  songs: [
    {
      id: 'song-a',
      title: 'Existing Song',
      artist: 'Pre-existing',
      status: 'idea',
      links: [],
      charts: [],
      tonalityStart: null,
      tonalityEnd: null,
      defaultLineup: {},
      baseEnergy: null,
      deezerTrackId: null,
      album: null,
      durationSeconds: null,
      isrcs: [],
      tags: [],
      createdAt: '2025-01-01T00:00:00.000Z',
    },
  ],
};

/**
 * @Blueprint test-query-hook
 * @BlueprintName Query Hook Test
 * @BlueprintUsage Use for testing a query or mutation hook, including its optimistic write and its rollback.
 * @BlueprintDescription Mounts a probe component that does nothing but publish the hook's `mutateAsync` into a slot, under a query client created for this test alone so no cache leaks between cases. The transport is a stubbed `fetch` returning a deferred promise, which is what lets the test read the cache while the request is still in flight and assert the optimistic write, then resolve the deferred with a 500 and assert the cache is back to its seeded value.
 */
describe('songs mutations — optimistic updates', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;

  beforeEach(() => {
    stub = null;
  });

  afterEach(() => {
    stub?.restore();
  });

  it('useCreateSong inserts the new row before the server replies', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(songKeys.list(), SEED_LIST);
    const pending = deferred<Response>();
    stub = stubFetch(() => pending.promise);

    const slot = createMutateSlot<ReturnType<typeof useCreateSong>['mutateAsync']>();
    const tree = mountWithClient(queryClient, <ProbeCreate sink={slot.sink} />);
    const send = slot.read();

    const inflight = send({ id: 'song-new', title: 'Brand New', artist: 'X', status: 'idea' });
    inflight.catch(() => undefined);
    await flushMicrotasks();

    const midflight = queryClient.getQueryData<OptimisticListShape>(songKeys.list());
    expect(midflight?.songs).toHaveLength(2);
    expect(midflight?.songs[0]?.title).toBe('Brand New');

    pending.resolve(
      jsonResponse({ song: { ...SEED_LIST.songs[0], id: 'srv', title: 'Brand New' } }, 201),
    );
    await flushMicrotasks();
    tree.unmount();
  });

  it('useCreateSong rolls back on 500', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(songKeys.list(), SEED_LIST);
    const pending = deferred<Response>();
    stub = stubFetch(() => pending.promise);

    const slot = createMutateSlot<ReturnType<typeof useCreateSong>['mutateAsync']>();
    const tree = mountWithClient(queryClient, <ProbeCreate sink={slot.sink} />);
    const send = slot.read();

    send({ id: 'song-new', title: 'Will Fail', status: 'idea' }).catch(() => undefined);
    await flushMicrotasks();
    expect(queryClient.getQueryData<OptimisticListShape>(songKeys.list())?.songs).toHaveLength(2);

    pending.resolve(jsonResponse({ error: 'boom' }, 500));
    await flushMicrotasks();

    const after = queryClient.getQueryData<OptimisticListShape>(songKeys.list());
    expect(after?.songs).toHaveLength(1);
    expect(after?.songs[0]?.id).toBe('song-a');
    tree.unmount();
  });

  it('useUpdateSong patches the cached row in place', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(songKeys.list(), SEED_LIST);
    const pending = deferred<Response>();
    stub = stubFetch(() => pending.promise);

    const slot = createMutateSlot<ReturnType<typeof useUpdateSong>['mutateAsync']>();
    const tree = mountWithClient(queryClient, <ProbeUpdate sink={slot.sink} />);
    const send = slot.read();

    send({ id: 'song-a', title: 'Renamed' }).catch(() => undefined);
    await flushMicrotasks();

    const midflight = queryClient.getQueryData<OptimisticListShape>(songKeys.list());
    expect(midflight?.songs[0]?.title).toBe('Renamed');

    pending.resolve(jsonResponse({ song: { ...SEED_LIST.songs[0], title: 'Renamed' } }));
    await flushMicrotasks();
    tree.unmount();
  });

  it('useUpdateSong takes the fields the server derived, which the client could not predict', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(songKeys.list(), SEED_LIST);
    const pending = deferred<Response>();
    stub = stubFetch(() => pending.promise);

    const slot = createMutateSlot<ReturnType<typeof useUpdateSong>['mutateAsync']>();
    const tree = mountWithClient(queryClient, <ProbeUpdate sink={slot.sink} />);
    const send = slot.read();

    send({ id: 'song-a', deezerTrackId: '67238735', spotifyTrackId: null }).catch(() => undefined);
    await flushMicrotasks();

    const midflight = queryClient.getQueryData<OptimisticListShape>(songKeys.list());
    expect(midflight?.songs[0]?.spotifyTrackId).toBeNull();

    pending.resolve(
      jsonResponse({
        song: {
          ...SEED_LIST.songs[0],
          deezerTrackId: '67238735',
          spotifyTrackId: '2Foc5Q5nqNiosCNqttzHof',
        },
      }),
    );
    await flushMicrotasks();

    const settled = queryClient.getQueryData<OptimisticListShape>(songKeys.list());
    expect(settled?.songs[0]?.spotifyTrackId).toBe('2Foc5Q5nqNiosCNqttzHof');
    tree.unmount();
  });

  it('shows the title that waits on the page of a song first read in the list', async () => {
    const queryClient = createIsolatedQueryClient();
    const body = JSON.stringify({ title: 'New title' });
    const renamed = buildKeptChange({ root: 'songs', path: '/api/songs/song-a', body });
    const listing = vi.spyOn(outbox, 'listWaiting').mockReturnValue([renamed]);
    stub = stubFetch(() => Promise.resolve(jsonResponse(SEED_LIST)));
    await queryClient.query(songsListQueryOptions());
    listing.mockRestore();

    expect(queryClient.getQueryData(songKeys.byId('song-a'))).toEqual({
      song: { ...SEED_LIST.songs[0], title: 'New title' },
    });
  });

  it('useDeleteSong leaves no detail of the song when a list read before the deletion answers after it', async () => {
    const queryClient = createIsolatedQueryClient();
    const lateList = deferred<Response>();
    stub = stubFetch((request) =>
      request.method === 'DELETE' ? Promise.resolve(jsonResponse({ ok: true })) : lateList.promise,
    );
    const slot = createMutateSlot<ReturnType<typeof useDeleteSong>['mutateAsync']>();
    const tree = mountWithClient(queryClient, <ProbeDelete sink={slot.sink} />);
    const reading = queryClient.query(songsListQueryOptions()).catch(() => undefined);
    await flushMicrotasks();

    await slot.read()({ id: 'song-a' });
    lateList.resolve(jsonResponse(SEED_LIST));
    await reading;
    await flushMicrotasks();

    expect(queryClient.getQueryData(songKeys.byId('song-a'))).toBeUndefined();
    tree.unmount();
  });

  it('useDeleteSong removes the row and restores it on 500', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(songKeys.list(), SEED_LIST);
    const pending = deferred<Response>();
    stub = stubFetch(() => pending.promise);

    const slot = createMutateSlot<ReturnType<typeof useDeleteSong>['mutateAsync']>();
    const tree = mountWithClient(queryClient, <ProbeDelete sink={slot.sink} />);
    const send = slot.read();

    send({ id: 'song-a' }).catch(() => undefined);
    await flushMicrotasks();
    expect(queryClient.getQueryData<OptimisticListShape>(songKeys.list())?.songs).toHaveLength(0);

    pending.resolve(jsonResponse({ error: 'boom' }, 500));
    await flushMicrotasks();
    const after = queryClient.getQueryData<OptimisticListShape>(songKeys.list());
    expect(after?.songs).toHaveLength(1);
    tree.unmount();
  });
});

describe("songs mutations — another member's earlier change", () => {
  let stub: ReturnType<typeof stubFetch> | null = null;

  afterEach(() => {
    stub?.restore();
  });

  it("keeps the songs stale after this member's own update, so the other change still loads", async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(songKeys.list(), SEED_LIST);
    queryClient.setQueryData(songKeys.byId('song-a'), { song: SEED_LIST.songs[0] });
    for (const filter of selectInvalidationFilters(['songs'])) {
      await queryClient.invalidateQueries(filter);
    }
    const pending = deferred<Response>();
    stub = stubFetch(() => pending.promise);

    const slot = createMutateSlot<ReturnType<typeof useUpdateSong>['mutateAsync']>();
    const tree = mountWithClient(queryClient, <ProbeUpdate sink={slot.sink} />);
    const send = slot.read();

    send({ id: 'song-a', title: 'Renamed' }).catch(() => undefined);
    await flushMicrotasks();
    pending.resolve(jsonResponse({ song: { ...SEED_LIST.songs[0], title: 'Renamed' } }));
    await flushMicrotasks();

    const settled = queryClient.getQueryData<OptimisticListShape>(songKeys.list());
    expect(settled?.songs[0]?.title).toBe('Renamed');
    expect(queryClient.getQueryState(songKeys.list())?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(songKeys.byId('song-a'))?.isInvalidated).toBe(true);
    tree.unmount();
  });
});
