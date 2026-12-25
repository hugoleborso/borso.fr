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

  it('moves a break back at once with its song', async () => {
    stub = stubFetch(async () => jsonResponse({ breaks: [INTERMISSION] }));
    const { queryClient, showEntries, slot, tree } = openSetlist(['a', 'b', 'c'], [INTERMISSION]);
    await flushMicrotasks();

    const precedingIds = slot.read().rememberPlace('b');
    slot.read().withdrawSong(1);
    showEntries(['a', 'c']);
    expect(readBreaks(queryClient)?.[0]?.songsBefore).toBe(1);
    slot.read().returnSong('b', precedingIds);
    expect(readBreaks(queryClient)?.[0]?.songsBefore).toBe(2);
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

  it('remembers the songs before one while the breaks are not read', () => {
    stub = stubFetch(() => new Promise(() => undefined));
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData<EntriesCache>(setlistKeys.entriesOf(SETLIST_ID), {
      entries: [makeEntry('a', 0), makeEntry('b', 1)],
    });
    const slot = createMutateSlot<SetlistBreakActions>();
    const tree = mountWithClient(queryClient, <ProbeBreakActions sink={slot.sink} />);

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

    const takeBreaksBack = slot.read().returnSong('b', precedingIds);
    takeBreaksBack();

    expect(readBreaks(queryClient)?.[0]?.songsBefore).toBe(1);
    expect(queryClient.getQueryState(setlistKeys.breaksOf(SETLIST_ID))?.isInvalidated).toBe(true);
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
