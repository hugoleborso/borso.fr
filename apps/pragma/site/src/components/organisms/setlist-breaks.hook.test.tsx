import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createIsolatedQueryClient,
  createMutateSlot,
  deferred,
  flushMicrotasks,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { useDeleteSetlistEntry } from '../../lib/queries/setlist-entries.queries';
import { setlistKeys } from '../../lib/queries/setlists.queries';
import type { EntriesCache, MinimalSetlistEntry } from '../../lib/queries/setlists.utils';
import { type SetlistBreakActions, useSetlistBreakActions } from './setlist-breaks.hook';

const SETLIST_ID = '00000000-0000-4000-8000-000000000001';
const INTERMISSION = {
  id: 'p',
  setlistId: SETLIST_ID,
  label: 'Intermission',
  position: 2,
  songsBefore: 2,
};

function makeEntry(id: string, position: number): MinimalSetlistEntry {
  return {
    id,
    songId: `song-${id}`,
    position,
    energy: null,
    keyOverride: null,
    capo: null,
    notes: '',
    lineupOverride: null,
  };
}

function ProbeBreakActions({ sink }: { sink: (actions: SetlistBreakActions) => void }): null {
  sink(useSetlistBreakActions(SETLIST_ID, () => undefined));
  return null;
}

type RemoveSong = (entryId: string, songIndex: number, onFailure: () => void) => void;

function ProbeRemoval({ sink }: { sink: (remove: RemoveSong) => void }): null {
  const actions = useSetlistBreakActions(SETLIST_ID, () => undefined);
  const removeEntry = useDeleteSetlistEntry();
  sink((entryId, songIndex, onFailure) => {
    const failRemoval = actions.withdrawSong(songIndex, onFailure);
    removeEntry.mutateAsync({ setlistId: SETLIST_ID, entryId }).catch(failRemoval);
  });
  return null;
}

function readBreaks(queryClient: ReturnType<typeof createIsolatedQueryClient>) {
  return queryClient.getQueryData<{ breaks: (typeof INTERMISSION)[] }>(
    setlistKeys.breaksOf(SETLIST_ID),
  )?.breaks;
}

// @FollowsBlueprint test-query-hook
describe('useSetlistBreakActions', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;
  afterEach(() => {
    stub?.restore();
    stub = null;
  });

  function listMethods(): readonly string[] {
    return (stub?.calls ?? []).map((request) => request.method);
  }

  it('puts a break back after the song before it, once that song is restored', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData<EntriesCache>(setlistKeys.entriesOf(SETLIST_ID), {
      entries: [makeEntry('a', 0), makeEntry('b', 1), makeEntry('c', 3)],
    });
    queryClient.setQueryData(setlistKeys.breaksOf(SETLIST_ID), { breaks: [INTERMISSION] });
    stub = stubFetch(async (request) =>
      request.method === 'PUT'
        ? jsonResponse({ id: SETLIST_ID, entryIds: [] })
        : jsonResponse({ breaks: [INTERMISSION] }),
    );
    const slot = createMutateSlot<SetlistBreakActions>();
    const tree = mountWithClient(queryClient, <ProbeBreakActions sink={slot.sink} />);
    await flushMicrotasks();

    const putBreaksBack = slot.read().rememberPlacement(1);
    slot.read().withdrawSong(1, () => undefined);
    expect(readBreaks(queryClient)?.[0]?.songsBefore).toBe(1);
    queryClient.setQueryData<EntriesCache>(setlistKeys.entriesOf(SETLIST_ID), {
      entries: [makeEntry('a', 0), makeEntry('restored', 1), makeEntry('c', 2)],
    });
    putBreaksBack();
    await flushMicrotasks();

    const reorder = stub.calls.find((request) => request.method === 'PUT');
    expect(await reorder?.clone().json()).toEqual({ entryIds: ['a', 'restored', 'p', 'c'] });
    expect(readBreaks(queryClient)?.[0]?.songsBefore).toBe(2);
    tree.unmount();
  });

  it('keeps a break added between the removal and the undo, so the reorder names every item', async () => {
    const queryClient = createIsolatedQueryClient();
    const addedAfterFirstSong = {
      ...INTERMISSION,
      id: 'y',
      label: '',
      position: 1,
      songsBefore: 1,
    };
    queryClient.setQueryData<EntriesCache>(setlistKeys.entriesOf(SETLIST_ID), {
      entries: [makeEntry('a', 0), makeEntry('b', 1), makeEntry('c', 3)],
    });
    queryClient.setQueryData(setlistKeys.breaksOf(SETLIST_ID), { breaks: [INTERMISSION] });
    stub = stubFetch(async (request) =>
      request.method === 'PUT'
        ? jsonResponse({ id: SETLIST_ID, entryIds: [] })
        : jsonResponse({ breaks: [INTERMISSION] }),
    );
    const slot = createMutateSlot<SetlistBreakActions>();
    const tree = mountWithClient(queryClient, <ProbeBreakActions sink={slot.sink} />);
    await flushMicrotasks();

    const putBreaksBack = slot.read().rememberPlacement(1);
    slot.read().withdrawSong(1, () => undefined);
    queryClient.setQueryData(setlistKeys.breaksOf(SETLIST_ID), {
      breaks: [addedAfterFirstSong, { ...INTERMISSION, songsBefore: 1 }],
    });
    queryClient.setQueryData<EntriesCache>(setlistKeys.entriesOf(SETLIST_ID), {
      entries: [makeEntry('a', 0), makeEntry('restored', 1), makeEntry('c', 2)],
    });
    putBreaksBack();
    await flushMicrotasks();

    const reorder = stub.calls.find((request) => request.method === 'PUT');
    expect(await reorder?.clone().json()).toEqual({
      entryIds: ['a', 'y', 'restored', 'p', 'c'],
    });
    tree.unmount();
  });

  it('says a removal was refused and puts the break where the server has it, after a later one', async () => {
    const queryClient = createIsolatedQueryClient();
    const breakAfterFirst = { ...INTERMISSION, position: 1, songsBefore: 1 };
    queryClient.setQueryData(setlistKeys.breaksOf(SETLIST_ID), { breaks: [breakAfterFirst] });
    stub = stubFetch(async (request) => {
      if (request.method === 'GET') return jsonResponse({ breaks: [breakAfterFirst] });
      return request.url.endsWith('/a') ? jsonResponse({}, 500) : jsonResponse({ ok: true });
    });
    const slot = createMutateSlot<RemoveSong>();
    const tree = mountWithClient(queryClient, <ProbeRemoval sink={slot.sink} />);
    await flushMicrotasks();
    const onFailure = vi.fn();

    slot.read()('a', 0, onFailure);
    slot.read()('b', 0, vi.fn());

    expect(readBreaks(queryClient)?.[0]?.songsBefore).toBe(0);
    await vi.waitFor(() => expect(readBreaks(queryClient)?.[0]?.songsBefore).toBe(1));
    expect(onFailure).toHaveBeenCalledOnce();
    tree.unmount();
  });

  it('writes a break added, renamed or removed, and says each refusal', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(setlistKeys.breaksOf(SETLIST_ID), { breaks: [INTERMISSION] });
    stub = stubFetch(async (request) =>
      request.method === 'GET' ? jsonResponse({ breaks: [INTERMISSION] }) : jsonResponse({}, 500),
    );
    const onFailure = vi.fn();
    const { result } = renderHook(() => useSetlistBreakActions(SETLIST_ID, onFailure), {
      wrapper: ({ children }: { readonly children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });
    const { listProps } = result.current;

    expect(listProps.breaks).toEqual([INTERMISSION]);
    listProps.onAddBreakAfter('a');
    listProps.onRenameBreak('p', 'Pause');
    listProps.onRemoveBreak('p');
    await vi.waitFor(() => expect(onFailure).toHaveBeenCalledTimes(3));

    const writes = stub.calls.filter((request) => request.method !== 'GET');
    const bodies = await Promise.all(writes.map(async (request) => await request.clone().text()));
    expect(writes.map(({ method, url }) => [method, new URL(url).pathname])).toEqual([
      ['POST', `/api/setlists/${SETLIST_ID}/breaks`],
      ['PUT', `/api/setlists/${SETLIST_ID}/breaks/p`],
      ['DELETE', `/api/setlists/${SETLIST_ID}/breaks/p`],
    ]);
    expect(bodies).toEqual(['{"afterEntryId":"a","label":""}', '{"label":"Pause"}', '']);
  });

  it('puts the breaks it remembers back when the cache was emptied since', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(setlistKeys.breaksOf(SETLIST_ID), { breaks: [INTERMISSION] });
    stub = stubFetch(async (request) =>
      request.method === 'PUT' ? jsonResponse({}) : await new Promise<Response>(() => undefined),
    );
    const slot = createMutateSlot<SetlistBreakActions>();
    const tree = mountWithClient(queryClient, <ProbeBreakActions sink={slot.sink} />);
    const putBreaksBack = slot.read().rememberPlacement(1);
    queryClient.removeQueries({ queryKey: setlistKeys.all });

    putBreaksBack();
    await flushMicrotasks();

    const reorder = stub.calls.find((request) => request.method === 'PUT');
    expect(await reorder?.clone().json()).toEqual({ entryIds: ['p'] });
    tree.unmount();
  });

  it('offers no break before they load', () => {
    stub = stubFetch(async () => await new Promise<Response>(() => undefined));
    const slot = createMutateSlot<SetlistBreakActions>();
    const tree = mountWithClient(
      createIsolatedQueryClient(),
      <ProbeBreakActions sink={slot.sink} />,
    );

    expect(slot.read().listProps.breaks).toEqual([]);
    tree.unmount();
  });

  it('reads the breaks again only once a break sent after a refused removal is stored', async () => {
    const queryClient = createIsolatedQueryClient();
    const atThree = { ...INTERMISSION, songsBefore: 3 };
    const added = { ...INTERMISSION, id: 'q', songsBefore: 1 };
    queryClient.setQueryData(setlistKeys.breaksOf(SETLIST_ID), { breaks: [atThree] });
    const stored = deferred<Response>();
    stub = stubFetch(async (request) => {
      if (request.method === 'DELETE') return jsonResponse({}, 500);
      return request.method === 'POST'
        ? await stored.promise
        : jsonResponse({ breaks: [added, atThree] });
    });
    const remove = createMutateSlot<RemoveSong>();
    const actions = createMutateSlot<SetlistBreakActions>();
    const tree = mountWithClient(
      queryClient,
      <>
        <ProbeRemoval sink={remove.sink} />
        <ProbeBreakActions sink={actions.sink} />
      </>,
    );
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    stub.calls.splice(0);
    const onFailure = vi.fn();

    remove.read()('a', 0, onFailure);
    actions.read().listProps.onAddBreakAfter('b');
    await vi.waitFor(() => expect(onFailure).toHaveBeenCalled());
    await vi.waitFor(() => expect(listMethods()).toContain('POST'));
    await flushMicrotasks();
    expect(listMethods()).toEqual(['DELETE', 'POST']);
    stored.resolve(jsonResponse({ breaks: [added, atThree] }));

    await vi.waitFor(() => expect(listMethods()).toEqual(['DELETE', 'POST', 'GET']));
    expect(readBreaks(queryClient)).toEqual([added, atThree]);
    tree.unmount();
  });

  it.each([
    ['loaded', { breaks: [INTERMISSION] }],
    ['never loaded', undefined],
  ])('reads breaks %s again when a removal interrupts their read', async (_name, cached) => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(setlistKeys.breaksOf(SETLIST_ID), cached);
    const interrupted = deferred<Response>();
    const reads = [interrupted.promise].values();
    const afterRemoval = { ...INTERMISSION, songsBefore: 1 };
    stub = stubFetch(async (request) =>
      request.method === 'GET'
        ? await (reads.next().value ?? jsonResponse({ breaks: [afterRemoval] }))
        : jsonResponse({ ok: true }),
    );
    const slot = createMutateSlot<RemoveSong>();
    const tree = mountWithClient(queryClient, <ProbeRemoval sink={slot.sink} />);
    await vi.waitFor(() => expect(listMethods()).toEqual(['GET']));

    slot.read()('a', 0, vi.fn());
    interrupted.resolve(jsonResponse({ breaks: [INTERMISSION] }));

    await vi.waitFor(() => expect(listMethods()).toEqual(['GET', 'DELETE', 'GET']));
    await vi.waitFor(() => expect(readBreaks(queryClient)).toEqual([afterRemoval]));
    tree.unmount();
  });

  it('sends no reorder when the setlist held no break', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(setlistKeys.breaksOf(SETLIST_ID), { breaks: [] });
    stub = stubFetch(async () => jsonResponse({ breaks: [] }));
    const slot = createMutateSlot<SetlistBreakActions>();
    const tree = mountWithClient(queryClient, <ProbeBreakActions sink={slot.sink} />);
    await flushMicrotasks();

    slot.read().rememberPlacement(0)();
    await flushMicrotasks();

    expect(stub.calls.some((request) => request.method === 'PUT')).toBe(false);
    tree.unmount();
  });
});
