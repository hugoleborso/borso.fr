import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { useSetlistBreaks } from '../../lib/queries/setlist-breaks.queries';
import { useSetlistEntries } from '../../lib/queries/setlist-entries.queries';
import { setlistKeys } from '../../lib/queries/setlists.queries';
import { listItemIds } from './setlist-breaks.core';
import { useSetlistRemoval } from './setlist-removal.hook';

const SETLIST_ID = '00000000-0000-4000-8000-000000000001';

interface SetlistServer {
  readonly items: string[];
  readonly refusals: Set<string>;
  readonly held: Map<string, Promise<unknown>>;
}

function describeSetlist(items: readonly string[]) {
  const songs = items.filter((id) => id !== 'break');
  return {
    entries: songs.map((id) => ({
      id,
      songId: id.replace('new-', ''),
      position: items.indexOf(id),
      energy: null,
      keyOverride: null,
      capo: null,
      notes: '',
      lineupOverride: null,
    })),
    breaks: items.flatMap((id, position) =>
      id === 'break' ? [{ id, label: '', position, songsBefore: position }] : [],
    ),
  };
}

async function answer(server: SetlistServer, request: Request): Promise<Response> {
  const { method } = request;
  if (method === 'GET') return jsonResponse(describeSetlist(server.items));
  const target = method === 'DELETE' ? (request.url.split('/').at(-1) ?? '') : method;
  await server.held.get(target);
  if (server.refusals.has(target)) return jsonResponse({}, 500);
  const body: { songId?: string; entryIds?: string[] } =
    method === 'DELETE' ? {} : await request.clone().json();
  if (method === 'DELETE') server.items.splice(server.items.indexOf(target), 1);
  if (body.entryIds !== undefined) server.items.splice(0, Infinity, ...body.entryIds);
  if (body.songId === undefined) return jsonResponse({});
  const id = `new-${body.songId}`;
  server.items.push(id);
  const entry = describeSetlist(server.items).entries.find((stored) => stored.id === id);
  return jsonResponse({ entry }, 201);
}

// @FollowsBlueprint test-query-hook
describe('useSetlistRemoval', () => {
  let stub: FetchStub | null = null;
  afterEach(() => {
    stub?.restore();
    stub = null;
  });

  async function openSetlist(items: string[]) {
    const server: SetlistServer = { items, refusals: new Set(), held: new Map() };
    stub = stubFetch(async (request) => await answer(server, request));
    const onFailure = vi.fn();
    const queryClient = createIsolatedQueryClient();
    const drawn: string[] = [];
    const { result } = renderHook(
      () => {
        const songs = useSetlistEntries(SETLIST_ID).data?.entries ?? [];
        const breaks = useSetlistBreaks(SETLIST_ID).data?.breaks ?? [];
        const shown = listItemIds(
          songs.map((song) => song.id),
          breaks,
        );
        drawn.push(shown.join(' '));
        return { shown, removal: useSetlistRemoval(SETLIST_ID, songs, breaks, onFailure) };
      },
      {
        wrapper: ({ children }: { readonly children: ReactNode }) => (
          <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        ),
      },
    );
    await vi.waitFor(() => expect(result.current.shown).toEqual(items));
    const remove = async (id: string) => {
      act(() => result.current.removal.remove(id));
      await vi.waitFor(() => expect(result.current.shown).not.toContain(id));
    };
    const undo = () => {
      const { offered, undo: undoRemoval } = result.current.removal;
      if (offered === null) throw new Error('nothing to undo');
      act(() => undoRemoval(offered));
    };
    const settle = async () =>
      await vi.waitFor(() => {
        expect(queryClient.isMutating() + queryClient.isFetching()).toBe(0);
      });
    return { drawn, queryClient, server, result, onFailure, remove, undo, settle };
  }

  it('puts the song and the break back at once, before the server answers', async () => {
    const { server, result, onFailure, remove, undo, settle } = await openSetlist([
      'a',
      'b',
      'break',
      'c',
    ]);

    await remove('b');
    expect(result.current.removal.offered?.entry.id).toBe('b');
    await settle();
    server.held.set('POST', deferred<undefined>().promise);
    undo();

    await vi.waitFor(() => expect(result.current.shown).toEqual(['a', 'b', 'break', 'c']));
    expect(result.current.removal.offered).toBeNull();
    expect(onFailure).not.toHaveBeenCalled();
  });

  it('never draws a song and its break one without the other', async () => {
    const { drawn, server, remove, undo, settle } = await openSetlist(['a', 'b', 'break', 'c']);
    drawn.splice(0);

    await remove('a');
    await settle();
    undo();
    await settle();
    await remove('b');
    server.refusals.add('POST');
    await settle();
    undo();
    await settle();

    const allowed = ['a b break c', 'b break c', 'new-a b break c', 'new-a break c'];
    expect(new Set(drawn)).toEqual(new Set(allowed));
  });

  it('puts a break back with a refused song while a later removal waits', async () => {
    const { server, result, remove } = await openSetlist(['a', 'b', 'break', 'c', 'd']);
    server.refusals.add('a');
    const refusal = deferred<undefined>();
    server.held.set('a', refusal.promise).set('c', deferred<undefined>().promise);

    await remove('a');
    await remove('c');
    refusal.resolve(undefined);

    await vi.waitFor(() => expect(result.current.shown).toEqual(['a', 'b', 'break', 'd']));
  });

  it('puts three songs back where they stood when two removals are refused', async () => {
    const { server, result, remove, undo, settle } = await openSetlist([
      'a',
      'break',
      'b',
      'c',
      'd',
    ]);
    server.refusals.add('a').add('b');
    const refusal = deferred<undefined>();
    server.held.set('a', refusal.promise);

    await remove('a');
    await remove('b');
    await remove('c');
    refusal.resolve(undefined);
    await vi.waitFor(() => expect(result.current.shown).toEqual(['a', 'break', 'b', 'd']));
    await settle();
    undo();
    await vi.waitFor(() => expect(server.items).toEqual(['a', 'break', 'b', 'new-c', 'd']));
    await settle();

    expect(result.current.shown).toEqual(server.items);
  });

  it('puts two songs back in order when the second is removed while the first returns', async () => {
    const { server, result, remove, undo, settle } = await openSetlist(['a', 'b', 'c']);
    const creation = deferred<undefined>();
    server.held.set('POST', creation.promise);

    await remove('a');
    undo();
    await vi.waitFor(() => expect(result.current.shown).toEqual(['a', 'b', 'c']));
    await remove('b');
    creation.resolve(undefined);
    await vi.waitFor(() => expect(server.items).toEqual(['new-a', 'c']));
    await settle();
    undo();
    await vi.waitFor(() => expect(server.items).toEqual(['new-a', 'new-b', 'c']));
    await settle();

    expect(result.current.shown).toEqual(server.items);
  });

  it('leaves a break added meanwhile before the song where it is', async () => {
    const { queryClient, server, result, remove, undo, settle } = await openSetlist([
      'a',
      'b',
      'c',
    ]);
    server.held.set('POST', deferred<undefined>().promise);

    await remove('c');
    await settle();
    act(() => {
      queryClient.setQueryData(
        setlistKeys.breaksOf(SETLIST_ID),
        describeSetlist(['a', 'break', 'b']),
      );
    });
    await vi.waitFor(() => expect(result.current.shown).toEqual(['a', 'break', 'b']));
    undo();

    await vi.waitFor(() => expect(result.current.shown).toEqual(['a', 'break', 'b', 'c']));
  });

  it.each([
    ['the song just before it', ['a', 'b', 'c', 'd'], 'a', 'b', ['a', 'new-b', 'c', 'd']],
    ['the song just after it', ['a', 'b', 'c', 'd'], 'c', 'b', ['a', 'new-b', 'c', 'd']],
    [
      'the song between it and a break',
      ['a', 'b', 'c', 'break', 'd'],
      'b',
      'c',
      ['a', 'b', 'new-c', 'break', 'd'],
    ],
    [
      'a song before the break it follows',
      ['a', 'break', 'b', 'c'],
      'a',
      'b',
      ['a', 'break', 'new-b', 'c'],
    ],
  ])(
    'puts a song back where it stood when the removal of %s is refused',
    async (_name, items, refused, undone, order) => {
      const { server, result, onFailure, remove, undo, settle } = await openSetlist([...items]);
      const refusal = deferred<undefined>();
      server.refusals.add(refused);
      server.held.set(refused, refusal.promise);

      await remove(refused);
      await remove(undone);
      refusal.resolve(undefined);
      await vi.waitFor(() => expect(onFailure).toHaveBeenCalledWith('setlist.failure.remove'));
      await settle();
      undo();
      await vi.waitFor(() => expect(result.current.shown).toEqual(order));
      await settle();

      expect(server.items).toEqual(order);
      expect(result.current.shown).toEqual(order);
      expect(onFailure).toHaveBeenCalledOnce();
    },
  );

  it('withdraws the offer of a refused removal, and stores nothing when it was undone first', async () => {
    const { server, result, onFailure, remove, undo, settle } = await openSetlist(['a', 'b']);
    server.refusals.add('a').add('b');
    const firstRefusal = deferred<undefined>();
    const secondRefusal = deferred<undefined>();
    server.held.set('b', firstRefusal.promise).set('a', secondRefusal.promise);

    await remove('b');
    firstRefusal.resolve(undefined);
    await settle();
    await vi.waitFor(() => expect(result.current.removal.offered).toBeNull());
    await remove('a');
    undo();
    secondRefusal.resolve(undefined);
    await vi.waitFor(() => expect(onFailure).toHaveBeenCalledTimes(2));
    await settle();

    expect(onFailure.mock.calls).toEqual([['setlist.failure.remove'], ['setlist.failure.remove']]);
    expect(result.current.shown).toEqual(['a', 'b']);
    expect(server.items).toEqual(['a', 'b']);
  });

  it.each([
    ['is refused', 'POST', 'setlist.failure.restore', ['b', 'c']],
    ['loses its place', 'PUT', 'setlist.failure.reorder', ['b', 'c', 'new-a']],
  ])('says it when the return of a song %s', async (_name, method, failure, order) => {
    const { server, result, onFailure, remove, undo, settle } = await openSetlist(['a', 'b', 'c']);
    server.refusals.add(method);

    await remove('a');
    await settle();
    undo();
    await vi.waitFor(() => expect(onFailure).toHaveBeenCalledExactlyOnceWith(failure));
    await settle();

    expect(result.current.shown).toEqual(order);
    expect(server.items).toEqual(order);
  });

  it('removes nothing for a song the list does not hold', async () => {
    const { result } = await openSetlist(['a']);

    act(() => result.current.removal.remove('gone'));

    expect(result.current.removal.offered).toBeNull();
    expect(stub?.calls.some((request) => request.method === 'DELETE')).toBe(false);
  });
});
