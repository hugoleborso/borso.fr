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
import { useSetlistBreaks } from '../../lib/queries/setlist-breaks.queries';
import { useDeleteSetlistEntry } from '../../lib/queries/setlist-entries.queries';
import { setlistKeys } from '../../lib/queries/setlists.queries';
import { type SetlistBreakListProps, useSetlistBreakActions } from './setlist-breaks.hook';

const SETLIST_ID = '00000000-0000-4000-8000-000000000001';
const INTERMISSION = {
  id: 'p',
  setlistId: SETLIST_ID,
  label: 'Intermission',
  position: 2,
  songsBefore: 2,
};

function ProbeBreakActions({ sink }: { sink: (actions: SetlistBreakListProps) => void }): null {
  sink(useSetlistBreakActions(SETLIST_ID, () => undefined));
  return null;
}

type RemoveSong = (entryId: string, precedingIds: readonly string[]) => Promise<unknown>;

function ProbeRemoval({ sink }: { sink: (remove: RemoveSong) => void }): null {
  useSetlistBreaks(SETLIST_ID);
  const removeEntry = useDeleteSetlistEntry();
  sink((entryId, precedingIds) =>
    removeEntry.mutateAsync({ setlistId: SETLIST_ID, entryId, precedingIds }),
  );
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
    const listProps = result.current;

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

  it('offers no break before they load', () => {
    stub = stubFetch(async () => await new Promise<Response>(() => undefined));
    const slot = createMutateSlot<SetlistBreakListProps>();
    const tree = mountWithClient(
      createIsolatedQueryClient(),
      <ProbeBreakActions sink={slot.sink} />,
    );

    expect(slot.read().breaks).toEqual([]);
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
    const actions = createMutateSlot<SetlistBreakListProps>();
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

    remove.read()('a', []).catch(onFailure);
    actions.read().onAddBreakAfter('b');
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

    void slot.read()('a', []);
    interrupted.resolve(jsonResponse({ breaks: [INTERMISSION] }));

    await vi.waitFor(() => expect(listMethods()).toEqual(['GET', 'DELETE', 'GET']));
    await vi.waitFor(() => expect(readBreaks(queryClient)).toEqual([afterRemoval]));
    tree.unmount();
  });
});
