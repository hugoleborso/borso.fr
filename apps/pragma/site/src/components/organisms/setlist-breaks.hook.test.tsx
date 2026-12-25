// @vitest-environment jsdom
import { failureNoticeOf } from '../../lib/failure-notice.store';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

function openSetlist(shownIds: readonly string[], breaks: readonly object[]) {
  const queryClient = createIsolatedQueryClient();
  const showEntries = (ids: readonly string[]): void => {
    queryClient.setQueryData<EntriesCache>(setlistKeys.entriesOf(SETLIST_ID), {
      entries: ids.map((id, position) => makeEntry(id, position)),
    });
  };
  showEntries(shownIds);
  queryClient.setQueryData(setlistKeys.breaksOf(SETLIST_ID), { breaks });
  const slot = createMutateSlot<SetlistBreakActions>();
  const tree = mountWithClient(queryClient, <ProbeBreakActions sink={slot.sink} />);
  return { queryClient, showEntries, slot, tree };
}

// @FollowsBlueprint test-query-hook
describe('useSetlistBreakActions', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;
  afterEach(() => {
    stub?.restore();
    stub = null;
  });

  it('moves a break back at once with its song, then sends the order it shows', async () => {
    stub = stubFetch(async () => jsonResponse({ breaks: [INTERMISSION] }));
    const { queryClient, showEntries, slot, tree } = openSetlist(['a', 'b', 'c'], [INTERMISSION]);
    await flushMicrotasks();

    const precedingIds = slot.read().rememberPlace('b');
    slot.read().withdrawSong(1);
    showEntries(['a', 'c']);
    expect(readBreaks(queryClient)?.[0]?.songsBefore).toBe(1);
    const returned = slot.read().returnSong('b', precedingIds);
    expect(readBreaks(queryClient)?.[0]?.songsBefore).toBe(2);
    showEntries(['a', 'b', 'c']);
    returned.sendOrder();
    await flushMicrotasks();

    const order = stub.calls.find((request) => request.method === 'PUT');
    expect(await order?.clone().json()).toEqual({ entryIds: ['a', 'b', 'p', 'c'] });
    tree.unmount();
  });

  it('remembers a song already removed before the one it is asked about', () => {
    stub = stubFetch(() => new Promise(() => undefined));
    const { showEntries, slot, tree } = openSetlist(['a', 'b', 'c'], []);

    slot.read().rememberPlace('a');
    showEntries(['b', 'c']);

    expect(slot.read().rememberPlace('b')).toEqual(['a']);
    tree.unmount();
  });

  it('finds nothing before a break when no song was read', () => {
    stub = stubFetch(() => new Promise(() => undefined));
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(setlistKeys.breaksOf(SETLIST_ID), { breaks: [INTERMISSION] });
    const slot = createMutateSlot<SetlistBreakActions>();
    const tree = mountWithClient(queryClient, <ProbeBreakActions sink={slot.sink} />);

    expect(slot.read().rememberPlace(INTERMISSION.id)).toEqual([]);
    tree.unmount();
  });

  it('takes the break off its old place again when the song does not come back', async () => {
    stub = stubFetch(() => new Promise(() => undefined));
    const { queryClient, showEntries, slot, tree } = openSetlist(['a', 'b', 'c'], [INTERMISSION]);
    const precedingIds = slot.read().rememberPlace('b');
    slot.read().withdrawSong(1);
    showEntries(['a', 'c']);

    const returned = slot.read().returnSong('b', precedingIds);
    returned.takeBreaksBack();

    expect(readBreaks(queryClient)?.[0]?.songsBefore).toBe(1);
    expect(queryClient.getQueryState(setlistKeys.breaksOf(SETLIST_ID))?.isInvalidated).toBe(true);
    tree.unmount();
  });

  it.each([
    ['held no break', []],
    ['was not read', undefined],
  ])('sends no order when the setlist %s', async (_name, breaks) => {
    stub = stubFetch(() => new Promise(() => undefined));
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(
      setlistKeys.breaksOf(SETLIST_ID),
      breaks === undefined ? undefined : { breaks },
    );
    const slot = createMutateSlot<SetlistBreakActions>();
    const tree = mountWithClient(queryClient, <ProbeBreakActions sink={slot.sink} />);

    const { sendOrder, settleOrder } = slot.read().returnSong('b', []);
    sendOrder();
    await settleOrder();
    await flushMicrotasks();

    expect(stub.calls.some((request) => request.method === 'PUT')).toBe(false);
    tree.unmount();
  });

  it('sends the order shown once the song is stored, without reading again', async () => {
    stub = stubFetch(async () => jsonResponse({ breaks: [INTERMISSION] }));
    const { slot, tree } = openSetlist(['a', 'b', 'c'], [INTERMISSION]);
    await flushTasks();
    const readsBefore = stub.calls.length;

    await slot.read().returnSong('b', ['a']).settleOrder();
    await flushMicrotasks();

    const [order, ...others] = stub.calls.slice(readsBefore);
    expect(await order?.clone().json()).toEqual({ entryIds: ['a', 'b', 'p', 'c'] });
    expect(others).toEqual([]);
    tree.unmount();
  });

  it('keeps the break after its returned song when an older reading answers late', async () => {
    const lateReading = deferred<Response>();
    stub = stubFetch(() => lateReading.promise);
    const { queryClient, showEntries, slot, tree } = openSetlist(['a', 'b', 'c'], [INTERMISSION]);
    const precedingIds = slot.read().rememberPlace('b');
    slot.read().withdrawSong(1);
    showEntries(['a', 'c']);
    const reading = queryClient.refetchQueries({ queryKey: setlistKeys.breaksOf(SETLIST_ID) });

    slot.read().returnSong('b', precedingIds);
    lateReading.resolve(jsonResponse({ breaks: [{ ...INTERMISSION, songsBefore: 1 }] }));
    await reading;
    await flushTasks();

    expect(readBreaks(queryClient)?.[0]?.songsBefore).toBe(2);
    tree.unmount();
  });

  it('sends no order when a setlist without breaks is already in order', async () => {
    stub = stubFetch(async () => jsonResponse({ breaks: [] }));
    const { slot, tree } = openSetlist(['a', 'b'], []);
    await flushTasks();

    await slot.read().returnSong('b', ['a']).settleOrder();
    await flushMicrotasks();

    expect(stub.calls.some((request) => request.method === 'PUT')).toBe(false);
    tree.unmount();
  });

  it('reads a stale setlist again, and puts back in place a song it did not show', async () => {
    const stored = ['b', 'a', 'c'].map((id, position) => makeEntry(id, position));
    stub = stubFetch(async () => jsonResponse({ breaks: [] }));
    const { queryClient, showEntries, slot, tree } = openSetlist(['a', 'b', 'c'], []);
    await flushTasks();
    slot.read().rememberPlace('a');
    const queryKey = setlistKeys.entriesOf(SETLIST_ID);
    const readEntries = vi.fn(async () => await Promise.resolve({ entries: stored }));
    await queryClient.query({ queryKey, queryFn: readEntries });
    showEntries(['b', 'c']);
    await queryClient.invalidateQueries({ queryKey, refetchType: 'none' });
    const requestsBefore = stub.calls.length;
    readEntries.mockClear();

    await slot.read().returnSong('b', []).settleOrder();
    await flushMicrotasks();

    expect(readEntries).toHaveBeenCalledOnce();
    const [order, ...others] = stub.calls.slice(requestsBefore);
    expect(await order?.clone().json()).toEqual({ entryIds: ['a', 'b', 'c'] });
    expect(others).toEqual([]);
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

  it.each<[string, (actions: SetlistBreakActions) => void]>([
    ['a new break', (actions) => actions.listProps.onAddBreakAfter('a')],
    ['a rename', (actions) => actions.listProps.onRenameBreak('p', 'Raffle')],
    ['a removal', (actions) => actions.listProps.onRemoveBreak('p')],
    ['the undo of a song removal', (actions) => actions.returnSong('b', []).sendOrder()],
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
