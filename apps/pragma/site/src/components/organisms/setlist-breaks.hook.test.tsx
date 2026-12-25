// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import {
  listWrites,
  stubBand,
  whenBandIsRead,
  whenBandStarted,
} from '../../lib/band/band-start.test-utils';
import { failureNoticeOf, readToldRefusals } from '../../lib/failure-notice.store';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import {
  useDeleteSetlistEntry,
  useRestoreSetlistEntry,
  useSetlistEntries,
} from '../../lib/queries/setlist-entries.queries';
import { type SetlistBreakActions, useSetlistBreakActions } from './setlist-breaks.hook';

const SETLIST_ID = 'set-1';
const INTERMISSION = {
  id: 'p',
  setlistId: SETLIST_ID,
  label: 'Intermission',
  position: 2,
  songsBefore: 2,
};

function buildEntry(id: string, position: number) {
  const settings = { energy: null, keyOverride: null, capo: null, notes: '', lineupOverride: null };
  return { id, setlistId: SETLIST_ID, songId: `song-${id}`, position, ...settings };
}

const REMOVED = buildEntry('b', 1);
const LISTS = {
  '/api/setlists/entries': { entries: [buildEntry('a', 0), REMOVED, buildEntry('c', 3)] },
  '/api/setlists/breaks': { breaks: [INTERMISSION] },
};

function useSetlistScreen() {
  return {
    actions: useSetlistBreakActions(SETLIST_ID),
    entries: useSetlistEntries(SETLIST_ID).data?.entries.map(({ id }) => id),
    remove: useDeleteSetlistEntry(),
    restore: useRestoreSetlistEntry(),
  };
}

function neverAnswer(): Promise<Response> {
  return new Promise(() => undefined);
}

// @FollowsBlueprint test-query-hook
describe('useSetlistBreakActions', () => {
  let stub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  function render(server: FetchStub) {
    stub = server;
    const client = createIsolatedQueryClient();
    const notice = failureNoticeOf(client);
    const { result } = renderHook(useSetlistScreen, {
      wrapper: ({ children }: { readonly children: ReactNode }): JSX.Element => (
        <BandProvider isSendingChanges client={client}>
          {children}
        </BandProvider>
      ),
    });
    const readBreaks = () =>
      result.current.actions.listProps.breaks?.map(({ id, songsBefore }) => [id, songsBefore]);
    return { client, notice, result, readBreaks, server };
  }

  async function open(answerWrite: (request: Request) => Promise<Response>, lists: object = {}) {
    const screen = render(stubBand({ ...LISTS, ...lists }, answerWrite));
    await whenBandIsRead(screen.client);
    return screen;
  }

  async function removeAndPutBack({ result, readBreaks }: Awaited<ReturnType<typeof open>>) {
    const putBreaksBack = result.current.actions.rememberPlacement(1);
    act(() => result.current.remove.mutate({ setlistId: SETLIST_ID, entryId: 'b' }));
    await waitFor(() => expect(result.current.entries).toEqual(['a', 'c']));
    expect(readBreaks()).toContainEqual(['p', 1]);
    return async (): Promise<void> => {
      act(() => result.current.restore.mutate({ setlistId: SETLIST_ID, entry: REMOVED, index: 1 }));
      await waitFor(() => expect(result.current.entries).toEqual(['a', 'b', 'c']));
      act(putBreaksBack);
    };
  }

  it('puts a break back after the song before it, once that song is restored', async () => {
    const screen = await open(async (request) =>
      request.url.endsWith('/reorder') ? await neverAnswer() : jsonResponse({}),
    );
    const undo = await removeAndPutBack(screen);
    await undo();
    await waitFor(() => expect(screen.readBreaks()).toEqual([['p', 2]]));
    await waitFor(() =>
      expect(listWrites(screen.server)).toContain(`PUT /api/setlists/${SETLIST_ID}/reorder`),
    );
    const reorder = screen.server.calls.find(({ method }) => method === 'PUT');
    expect(await reorder?.clone().json()).toEqual({ entryIds: ['a', 'b', 'p', 'c'] });
  });

  it('keeps a break added between the removal and the undo where it was added', async () => {
    const screen = await open(neverAnswer);
    const undo = await removeAndPutBack(screen);
    act(() => screen.result.current.actions.listProps.onAddBreakAfter('a'));
    await waitFor(() => expect(screen.readBreaks()).toHaveLength(2));
    await undo();
    await waitFor(() => expect(screen.readBreaks()).toContainEqual(['p', 2]));
    expect(screen.readBreaks()).toContainEqual([expect.not.stringMatching(/^p$/u), 1]);
  });

  it('sends no reorder when the setlist held no break', async () => {
    const screen = await open(async () => jsonResponse({}), {
      '/api/setlists/breaks': { breaks: [] },
    });
    act(() => screen.result.current.actions.rememberPlacement(0)());
    expect(listWrites(screen.server)).toEqual([]);
  });

  it('shows a new break after its song before the server answers, and takes it back on a refusal', async () => {
    const answer = deferred<Response>();
    const { result, readBreaks, server } = await open(() => answer.promise);
    act(() => result.current.actions.listProps.onAddBreakAfter('a'));
    await waitFor(() => expect(readBreaks()).toHaveLength(2));
    const [inserted, known] = readBreaks() ?? [];
    expect([inserted?.[1], known]).toEqual([1, ['p', 2]]);
    await waitFor(() => expect(listWrites(server)).toHaveLength(1));
    const post = server.calls.find(({ method }) => method === 'POST');
    expect(await post?.clone().json()).toEqual({
      id: inserted?.[0],
      afterEntryId: 'a',
      label: '',
    });

    answer.resolve(jsonResponse({ error: 'not-found' }, 404));
    await waitFor(() => expect(readBreaks()).toEqual([['p', 2]]));
  });

  it('renames then deletes a break on the screen while neither answer has come', async () => {
    const { result, readBreaks } = await open(neverAnswer);
    act(() => result.current.actions.listProps.onRenameBreak('p', 'Raffle'));
    await waitFor(() => expect(result.current.actions.listProps.breaks?.[0]?.label).toBe('Raffle'));
    act(() => result.current.actions.listProps.onRemoveBreak('p'));
    await waitFor(() => expect(readBreaks()).toEqual([]));
  });

  it('does not say which breaks there are until they have come', async () => {
    const { readBreaks } = render(stubFetch(neverAnswer));
    await whenBandStarted();
    expect(readBreaks()).toBeUndefined();
  });

  it.each<[string, (actions: SetlistBreakActions) => void]>([
    ['a new break', (actions) => actions.listProps.onAddBreakAfter('a')],
    ['a rename', (actions) => actions.listProps.onRenameBreak('p', 'Raffle')],
    ['a removal', (actions) => actions.listProps.onRemoveBreak('p')],
  ])('has the notice tell when the server refuses %s', async (_name, makeChange) => {
    const { result } = await open(async () => jsonResponse({ error: 'not-found' }, 404));
    act(() => makeChange(result.current.actions));
    await waitFor(() => expect(readToldRefusals()).toHaveLength(1));
  });
});
