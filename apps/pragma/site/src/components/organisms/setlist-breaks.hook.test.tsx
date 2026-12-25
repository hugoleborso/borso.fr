// @vitest-environment jsdom
import { failureNoticeOf } from '../../lib/failure-notice.store';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createIsolatedQueryClient,
  createMutateSlot,
  deferred,
  flushMicrotasks,
  flushTasks,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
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
  sink(useSetlistBreakActions(SETLIST_ID));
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
    slot.read().withdrawSong(1);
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
    slot.read().withdrawSong(1);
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

  it('takes the break off its old place again when the server refuses the undo', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData<EntriesCache>(setlistKeys.entriesOf(SETLIST_ID), {
      entries: [makeEntry('a', 0), makeEntry('b', 1), makeEntry('c', 3)],
    });
    queryClient.setQueryData(setlistKeys.breaksOf(SETLIST_ID), { breaks: [INTERMISSION] });
    const refusal = deferred<Response>();
    stub = stubFetch((request) =>
      request.method === 'PUT' ? refusal.promise : new Promise(() => undefined),
    );
    const slot = createMutateSlot<SetlistBreakActions>();
    const tree = mountWithClient(queryClient, <ProbeBreakActions sink={slot.sink} />);

    const putBreaksBack = slot.read().rememberPlacement(1);
    slot.read().withdrawSong(1);
    putBreaksBack();
    await flushTasks();
    expect(readBreaks(queryClient)?.[0]?.songsBefore).toBe(2);
    refusal.resolve(jsonResponse({ error: 'not-found' }, 404));
    await flushTasks();
    expect(readBreaks(queryClient)?.[0]?.songsBefore).toBe(1);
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

  it('shows a new break after its song before the server answers, and takes it back on a refusal', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData<EntriesCache>(setlistKeys.entriesOf(SETLIST_ID), {
      entries: [makeEntry('a', 0), makeEntry('b', 1)],
    });
    queryClient.setQueryData(setlistKeys.breaksOf(SETLIST_ID), { breaks: [INTERMISSION] });
    const answer = deferred<Response>();
    stub = stubFetch(() => answer.promise);
    const slot = createMutateSlot<SetlistBreakActions>();
    const tree = mountWithClient(queryClient, <ProbeBreakActions sink={slot.sink} />);

    slot.read().listProps.onAddBreakAfter('a');
    await flushMicrotasks();

    const inserted = readBreaks(queryClient)?.[1];
    expect(inserted).toMatchObject({ label: '', songsBefore: 1 });
    const post = stub.calls.find((request) => request.method === 'POST');
    expect(await post?.clone().json()).toEqual({ id: inserted?.id, afterEntryId: 'a', label: '' });

    answer.resolve(jsonResponse({ error: 'not-found' }, 404));
    await flushMicrotasks();
    expect(readBreaks(queryClient)).toEqual([INTERMISSION]);
    tree.unmount();
  });

  it('renames then deletes a break on the screen while neither answer has come', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(setlistKeys.breaksOf(SETLIST_ID), { breaks: [INTERMISSION] });
    stub = stubFetch(() => new Promise(() => undefined));
    const slot = createMutateSlot<SetlistBreakActions>();
    const tree = mountWithClient(queryClient, <ProbeBreakActions sink={slot.sink} />);

    slot.read().listProps.onRenameBreak('p', 'Raffle');
    await flushMicrotasks();
    expect(readBreaks(queryClient)?.[0]?.label).toBe('Raffle');
    slot.read().listProps.onRemoveBreak('p');
    await flushMicrotasks();
    expect(readBreaks(queryClient)).toEqual([]);
    tree.unmount();
  });

  it('does not say which breaks there are until they have come', () => {
    stub = stubFetch(() => new Promise(() => undefined));
    const slot = createMutateSlot<SetlistBreakActions>();
    const tree = mountWithClient(
      createIsolatedQueryClient(),
      <ProbeBreakActions sink={slot.sink} />,
    );
    expect(slot.read().listProps.breaks).toBeUndefined();
    tree.unmount();
  });

  it('sends the remembered breaks alone when the cache was emptied before the undo', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(setlistKeys.breaksOf(SETLIST_ID), { breaks: [INTERMISSION] });
    stub = stubFetch(() => new Promise(() => undefined));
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

  it.each<[string, (actions: SetlistBreakActions) => void]>([
    ['a new break', (actions) => actions.listProps.onAddBreakAfter('a')],
    ['a rename', (actions) => actions.listProps.onRenameBreak('p', 'Raffle')],
    ['a removal', (actions) => actions.listProps.onRemoveBreak('p')],
    ['the undo of a song removal', (actions) => actions.rememberPlacement(1)()],
  ])('has the notice tell when the server refuses %s', async (_name, makeChange) => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(setlistKeys.breaksOf(SETLIST_ID), { breaks: [INTERMISSION] });
    stub = stubFetch(async (request) =>
      request.method === 'GET'
        ? jsonResponse({ breaks: [INTERMISSION] })
        : jsonResponse({ error: 'not-found' }, 404),
    );
    const notice = failureNoticeOf(queryClient);
    const slot = createMutateSlot<SetlistBreakActions>();
    const tree = mountWithClient(queryClient, <ProbeBreakActions sink={slot.sink} />);
    await flushMicrotasks();

    makeChange(slot.read());
    await flushTasks();

    expect(notice.readFailedChange()).toBe('common.writeFailed');
    tree.unmount();
  });
});
