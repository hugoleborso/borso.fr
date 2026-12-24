import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  useReorderSetlist,
  useRestoreSetlistEntry,
  useSetlistEntriesToReorder,
} from './setlist-entries.queries';
import { setlistKeys } from './setlists.queries';
import type { EntriesCache, MinimalSetlistEntry } from './setlists.utils';
import {
  createIsolatedQueryClient,
  createMutateSlot,
  deferred,
  flushMicrotasks,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from './queries.test-utils';

type RestoreMutate = ReturnType<typeof useRestoreSetlistEntry>['mutateAsync'];

function ProbeRestore({ sink }: { sink: (mutate: RestoreMutate) => void }): null {
  sink(useRestoreSetlistEntry().mutateAsync);
  return null;
}

const SETLIST_ID = '00000000-0000-4000-8000-000000000001';

function makeEntry(id: string, position: number, notes = ''): MinimalSetlistEntry {
  return {
    id,
    songId: `song-${id}`,
    position,
    energy: 3,
    keyOverride: 'Am',
    capo: 2,
    notes,
    lineupOverride: { member: ['guitar'] },
  };
}

const REMOVED = makeEntry('removed', 1, 'slow down');

function readOrder(queryClient: ReturnType<typeof createIsolatedQueryClient>): string[] {
  const cache = queryClient.getQueryData<EntriesCache>(setlistKeys.entriesOf(SETLIST_ID));
  return (cache?.entries ?? []).map((entry) => entry.id);
}

// @FollowsBlueprint test-query-hook
describe('useRestoreSetlistEntry', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;
  afterEach(() => {
    stub?.restore();
    stub = null;
  });

  interface StoredSetlist {
    readonly songIds: readonly string[];
    readonly breaks?: readonly object[];
    readonly creation?: Response | Promise<Response>;
    readonly breaksStatus?: number;
    readonly reorderStatus?: number;
  }

  function stubSetlist({
    songIds,
    breaks = [],
    breaksStatus = 200,
    creation,
    reorderStatus = 200,
  }: StoredSetlist) {
    stub = stubFetch(async (request) => {
      if (request.method === 'POST')
        return creation ?? jsonResponse({ entry: makeEntry('new', 9, 'slow down') }, 201);
      if (request.method === 'PUT') return jsonResponse({}, reorderStatus);
      return request.url.endsWith('/breaks')
        ? jsonResponse({ breaks }, breaksStatus)
        : jsonResponse({ entries: songIds.map((id, position) => makeEntry(id, position)) });
    });
    return stub;
  }

  function mountRestore(shownIds: readonly string[]) {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData<EntriesCache>(setlistKeys.entriesOf(SETLIST_ID), {
      entries: shownIds.map((id, position) => makeEntry(id, position)),
    });
    const slot = createMutateSlot<RestoreMutate>();
    const tree = mountWithClient(queryClient, <ProbeRestore sink={slot.sink} />);
    const restore = async (precedingIds: readonly string[], wasRemoved = true) =>
      await slot.read()({
        setlistId: SETLIST_ID,
        entry: REMOVED,
        precedingIds,
        wasRemoved: Promise.resolve(wasRemoved),
      });
    return { queryClient, tree, restore };
  }

  async function readWrites(): Promise<unknown[]> {
    const writes = (stub?.calls ?? []).filter((request) => request.method !== 'GET');
    return await Promise.all(
      writes.map(async (request): Promise<unknown> => [
        request.method,
        await request.clone().json(),
      ]),
    );
  }

  it('shows the entry at once, then stores its note, its lineup and its place among songs and breaks', async () => {
    const created = deferred<Response>();
    stubSetlist({
      songIds: ['back', 'a', 'c', 'new'],
      breaks: [{ id: 'p', label: '', position: 2, songsBefore: 2 }],
      creation: created.promise,
    });
    const { queryClient, tree, restore } = mountRestore(['a', 'c']);

    const restored = restore(['a']);
    await flushMicrotasks();
    expect(readOrder(queryClient)).toEqual(['a', 'removed', 'c']);
    created.resolve(jsonResponse({ entry: makeEntry('new', 2, 'slow down') }, 201));
    await restored;

    expect(readOrder(queryClient)).toEqual(['a', 'new', 'c']);
    expect(await readWrites()).toEqual([
      [
        'POST',
        {
          songId: 'song-removed',
          energy: 3,
          keyOverride: 'Am',
          capo: 2,
          notes: 'slow down',
          lineupOverride: { member: ['guitar'] },
        },
      ],
      ['PUT', { entryIds: ['back', 'a', 'new', 'p', 'c'] }],
    ]);
    tree.unmount();
  });

  it('stores nothing when the removal was refused, and leaves the list as it was', async () => {
    stubSetlist({ songIds: ['a', 'removed'] });
    const { queryClient, tree, restore } = mountRestore(['a', 'removed']);

    await expect(restore(['a'], false)).rejects.toThrow('refused');

    expect(await readWrites()).toEqual([]);
    expect(readOrder(queryClient)).toEqual(['a', 'removed']);
    tree.unmount();
  });

  it('takes the entry back out when the server refuses it', async () => {
    stubSetlist({ songIds: ['a', 'c'], creation: jsonResponse({}, 500) });
    const { queryClient, tree, restore } = mountRestore(['a', 'c']);

    await expect(restore([])).rejects.toThrow('restore 500');

    expect(readOrder(queryClient)).toEqual(['a', 'c']);
    tree.unmount();
  });

  it.each([
    ['is refused', { reorderStatus: 409 }],
    ['cannot be read', { breaksStatus: 500 }],
  ])('tells that the entry is stored elsewhere when its place %s', async (_name, statuses) => {
    stubSetlist({ songIds: ['a', 'c', 'new'], ...statuses });
    const { tree, restore } = mountRestore(['a', 'c']);

    await expect(restore([])).resolves.toMatchObject({ isPlaced: false });
    tree.unmount();
  });
});

type ReorderMutate = ReturnType<typeof useReorderSetlist>['mutate'];

function ProbeReorder({ sink }: { sink: (mutate: ReorderMutate) => void }): null {
  sink(useReorderSetlist().mutate);
  return null;
}

// @FollowsBlueprint test-query-hook
describe('useReorderSetlist', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;
  afterEach(() => {
    stub?.restore();
    stub = null;
  });

  it('moves the breaks with the songs, and takes both back when the order is refused', async () => {
    const queryClient = createIsolatedQueryClient();
    const breaks = [{ id: 'p', label: '', position: 1, songsBefore: 1 }];
    const readSongsBefore = () =>
      queryClient.getQueryData<{ breaks: typeof breaks }>(setlistKeys.breaksOf(SETLIST_ID))
        ?.breaks[0]?.songsBefore;
    queryClient.setQueryData<EntriesCache>(setlistKeys.entriesOf(SETLIST_ID), {
      entries: [makeEntry('a', 0), makeEntry('b', 2)],
    });
    queryClient.setQueryData(setlistKeys.breaksOf(SETLIST_ID), { breaks });
    const refusal = deferred<Response>();
    stub = stubFetch(async () => await refusal.promise);
    const slot = createMutateSlot<ReorderMutate>();
    const tree = mountWithClient(queryClient, <ProbeReorder sink={slot.sink} />);

    slot.read()({ setlistId: SETLIST_ID, entryIds: ['b', 'a', 'p'] });
    await flushMicrotasks();
    expect([readOrder(queryClient), readSongsBefore()]).toEqual([['b', 'a'], 2]);
    refusal.resolve(jsonResponse({}, 500));

    await vi.waitFor(() => expect(readOrder(queryClient)).toEqual(['a', 'b']));
    expect(readSongsBefore()).toBe(1);
    tree.unmount();
  });

  it('shows both drops at once and sends the second order only after the first answer', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData<EntriesCache>(setlistKeys.entriesOf(SETLIST_ID), {
      entries: [makeEntry('a', 0), makeEntry('b', 1), makeEntry('c', 2)],
    });
    const firstAnswer = deferred<Response>();
    stub = stubFetch(async () =>
      stub?.calls.length === 1 ? firstAnswer.promise : jsonResponse({ ok: true }),
    );
    const slot = createMutateSlot<ReorderMutate>();
    mountWithClient(queryClient, <ProbeReorder sink={slot.sink} />);

    slot.read()({ setlistId: SETLIST_ID, entryIds: ['b', 'a', 'c'] });
    await flushMicrotasks();
    slot.read()({ setlistId: SETLIST_ID, entryIds: ['b', 'c', 'a'] });
    await flushMicrotasks();

    expect(readOrder(queryClient)).toEqual(['b', 'c', 'a']);
    expect(stub.calls).toHaveLength(1);

    firstAnswer.resolve(jsonResponse({ ok: true }));
    await flushMicrotasks();

    const [first, second] = stub.calls;
    expect(await first?.clone().json()).toEqual({ entryIds: ['b', 'a', 'c'] });
    expect(await second?.clone().json()).toEqual({ entryIds: ['b', 'c', 'a'] });
  });
});

function ProbeEntriesToReorder({
  sink,
}: {
  sink: (state: { order: string[]; isFetchedAfterMount: boolean }) => void;
}): null {
  const query = useSetlistEntriesToReorder(SETLIST_ID);
  sink({
    order: (query.data?.entries ?? []).map((entry) => entry.id),
    isFetchedAfterMount: query.isFetchedAfterMount,
  });
  return null;
}

const APP_STALE_TIME_MS = 30_000;

// @FollowsBlueprint test-query-hook
describe('useSetlistEntriesToReorder', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;
  afterEach(() => {
    stub?.restore();
    stub = null;
  });

  it('refetches a restored order on mount and says so only once the server answered', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryDefaults(setlistKeys.all, { staleTime: APP_STALE_TIME_MS });
    queryClient.setQueryData<EntriesCache>(setlistKeys.entriesOf(SETLIST_ID), {
      entries: [makeEntry('a', 0), makeEntry('b', 1)],
    });
    const answer = deferred<Response>();
    stub = stubFetch(async () => answer.promise);
    const states: { order: string[]; isFetchedAfterMount: boolean }[] = [];
    const tree = mountWithClient(
      queryClient,
      <ProbeEntriesToReorder sink={(state) => states.push(state)} />,
    );
    await flushMicrotasks();

    expect(states.at(-1)).toStrictEqual({ order: ['a', 'b'], isFetchedAfterMount: false });

    answer.resolve(jsonResponse({ entries: [makeEntry('b', 0), makeEntry('a', 1)] }));

    await vi.waitFor(() => {
      expect(states.at(-1)).toStrictEqual({ order: ['b', 'a'], isFetchedAfterMount: true });
    });
    tree.unmount();
  });
});
