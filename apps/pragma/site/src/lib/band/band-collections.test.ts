// @vitest-environment jsdom
import { BAND_COLLECTION_NAMES } from '@domain/read-group.core';
import { createLiveQueryCollection } from '@tanstack/react-db';
import { dehydrate, hydrate, onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { selectOpeningWait } from '../../components/organisms/session-gate.core';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  stubFetch,
} from '../queries/queries.test-utils';
import { createBandClient, ignoreStreaksUnread } from './band.test-utils';
import { FakeBandServer } from './fake-band-server.test-utils';
import { type OpenedCollections, startBandCollections } from './band-collections.setup';
import { bandListKey } from './band-lists.core';
import { useBandRead } from './band-read.hook';

const REGISTRATIONS = bandListKey('registrations');

function buildConcert(id: string, date: string) {
  return { id, kind: 'concert', date, venue: id, preparedConcertId: null };
}

function registrationsPath(id: string): string {
  return `/api/concert-registrations/concerts/${id}/registrations`;
}

async function whenEveryListIsRead(queryClient: ReturnType<typeof createBandClient>) {
  await vi.waitFor(() => {
    const unread = BAND_COLLECTION_NAMES.filter(
      (name) => queryClient.getQueryData(bandListKey(name)) === undefined,
    );
    expect(unread).toEqual([]);
  });
}

// @FollowsBlueprint test-query-hook
describe('the collections of the band', () => {
  let server: FakeBandServer;
  let network: FetchStub;
  let opened: OpenedCollections | null = null;

  beforeEach(() => {
    server = new FakeBandServer();
    network = stubFetch(server.answer);
  });

  afterEach(() => {
    opened?.close();
    opened = null;
    network.restore();
    onlineManager.setOnline(true);
    vi.useRealTimers();
  });

  it('are one for each name the read routes are filed under, and no other', async () => {
    const queryClient = createBandClient();
    opened = startBandCollections(queryClient, ignoreStreaksUnread);
    expect(Object.keys(opened.collections).toSorted()).toEqual(
      [...BAND_COLLECTION_NAMES].toSorted(),
    );
    expect([...opened.rowsByName.keys()].toSorted()).toEqual([...BAND_COLLECTION_NAMES].toSorted());
    await whenEveryListIsRead(queryClient);
    expect(opened.collections.songs.toArray.map(({ title }) => title)).toEqual(['Creep', 'Maniac']);
  });

  it('show the rows of the disk before any request, and read them again', async () => {
    const first = createBandClient();
    opened = startBandCollections(first, ignoreStreaksUnread);
    await whenEveryListIsRead(first);
    const onDisk = dehydrate(first);
    opened.close();
    server.isCut = true;
    network.calls.length = 0;
    const second = createBandClient();
    hydrate(second, onDisk);
    opened = startBandCollections(second, ignoreStreaksUnread);
    expect(opened.collections.songs.size).toBe(2);
    expect(network.calls).toHaveLength(0);
    server.isCut = false;
    await vi.waitFor(() => expect(network.calls.length).toBeGreaterThan(0));
  });

  it('fill the lists already on the screen once a first read that failed succeeds', async () => {
    server.isCut = true;
    const queryClient = createBandClient();
    const { collections } = (opened = startBandCollections(queryClient, ignoreStreaksUnread));
    const shown = createLiveQueryCollection((query) => query.from({ song: collections.songs }));
    const showing = shown.subscribeChanges(() => undefined);
    await vi.waitFor(
      () => expect(queryClient.getQueryState(bandListKey('songs'))?.status).toBe('error'),
      { timeout: 5_000 },
    );
    server.isCut = false;
    await queryClient.refetchQueries({ queryKey: bandListKey('songs') });
    await vi.waitFor(() =>
      expect(shown.toArray.map(({ title }) => title).toSorted()).toEqual(['Creep', 'Maniac']),
    );
    showing.unsubscribe();
  });

  it('read a list whose first read the lost network held back, though a screen that asks nothing opened meanwhile', async () => {
    onlineManager.setOnline(false);
    const queryClient = createIsolatedQueryClient();
    opened = startBandCollections(queryClient, ignoreStreaksUnread);
    const readSongs = () => queryClient.getQueryState(bandListKey('songs'));
    await vi.waitFor(() => expect(readSongs()?.fetchStatus).toBe('paused'));
    const { unmount } = renderHook(() => useBandRead(['songs'], []), {
      wrapper: ({ children }) =>
        createElement(QueryClientProvider, { client: queryClient }, children),
    });
    onlineManager.setOnline(true);
    await vi.waitFor(() => expect(readSongs()?.fetchStatus).toBe('idle'));
    expect(readSongs()).toMatchObject({ status: 'success', error: null });
    unmount();
  });

  it('fail together when every request fails, and read the friends once the sessions are back', async () => {
    server.answers['/api/sessions'] = {
      sessions: [buildConcert('next', '2099-06-20T19:00:00.000Z')],
    };
    server.answers[registrationsPath('next')] = { registrations: [{ id: 'friend-1' }] };
    server.isCut = true;
    const queryClient = createBandClient();
    opened = startBandCollections(queryClient, ignoreStreaksUnread);
    const readWait = () => selectOpeningWait(queryClient.getQueryCache().getAll());
    await vi.waitFor(() => expect(readWait()).toBe('failed'), { timeout: 5_000 });
    expect(queryClient.getQueryState(REGISTRATIONS)?.error).toBe(
      queryClient.getQueryState(bandListKey('sessions'))?.error,
    );

    server.isCut = false;
    await queryClient.refetchQueries({ queryKey: bandListKey('sessions') });
    await vi.waitFor(() =>
      expect(opened?.collections.registrations.toArray.map(({ id }) => id)).toEqual(['friend-1']),
    );
  });

  it('ask for the friends of the next concert once at an opening', async () => {
    server.answers['/api/sessions'] = {
      sessions: [buildConcert('next', '2099-06-20T19:00:00.000Z')],
    };
    server.answers[registrationsPath('next')] = { registrations: [{ id: 'friend-1' }] };
    const queryClient = createBandClient();
    opened = startBandCollections(queryClient, ignoreStreaksUnread);
    await whenEveryListIsRead(queryClient);
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    const asked = server.reads.filter(({ url }) => url.endsWith(registrationsPath('next')));
    expect(asked).toHaveLength(1);
  });

  it('remember a row of the disk that left', async () => {
    const queryClient = createBandClient();
    queryClient.setQueryData(bandListKey('songs'), { etag: null, rows: server.songs });
    const { rowsByName } = (opened = startBandCollections(queryClient, ignoreStreaksUnread));
    server.songs = server.songs.filter(({ id }) => id !== 'song-1');
    expect(rowsByName.get('songs')?.findLeft('song-1')).toBeUndefined();
    await vi.waitFor(() =>
      expect(rowsByName.get('songs')?.findLeft('song-1')).toMatchObject({ title: 'Creep' }),
    );
    expect(rowsByName.get('songs')?.findLeft('song-2')).toBeUndefined();
  });

  it('spare a list that did not change, and read whole a list written meanwhile', async () => {
    const queryClient = createBandClient();
    opened = startBandCollections(queryClient, ignoreStreaksUnread);
    await whenEveryListIsRead(queryClient);
    const kept = queryClient.getQueryData(bandListKey('songs'));
    await queryClient.refetchQueries({ queryKey: bandListKey('songs') });
    expect(server.reads.at(-1)?.headers.get('if-none-match')).not.toBeNull();
    expect(queryClient.getQueryData(bandListKey('songs'))).toBe(kept);

    const renamed = { id: 'song-1', title: 'Karma', notes: '' };
    await opened.rowsByName.get('songs')?.confirm(
      {
        collection: 'songs',
        type: 'update',
        key: 'song-1',
        original: {},
        modified: renamed,
        changes: { title: 'Karma' },
      },
      { song: renamed },
      Date.now(),
    );
    expect(opened.collections.songs.get('song-1')?.title).toBe('Karma');
    await queryClient.refetchQueries({ queryKey: bandListKey('songs') });
    expect(server.reads.at(-1)?.headers.get('if-none-match')).toBeNull();
    expect(opened.collections.songs.get('song-1')?.title).toBe('Creep');
  });

  it('take the fields the server answered about rows they hold, add none, and are read whole next', async () => {
    const queryClient = createBandClient();
    opened = startBandCollections(queryClient, ignoreStreaksUnread);
    await whenEveryListIsRead(queryClient);
    const songs = opened.rowsByName.get('songs');
    const answer = { id: 'song-1', spotifyTrackId: 'track-1' };
    await songs?.mergeAnswered([answer, { ...answer, id: 'song-the-phone-lacks' }]);
    expect(queryClient.getQueryData(bandListKey('songs'))).toMatchObject({
      etag: null,
      rows: [
        { id: 'song-1', title: 'Creep', notes: '', spotifyTrackId: 'track-1' },
        { id: 'song-2', title: 'Maniac', notes: '' },
      ],
    });
  });

  it('keep the answered fields and what another member wrote when a read left before them arrives after', async () => {
    const queryClient = createBandClient();
    opened = startBandCollections(queryClient, ignoreStreaksUnread);
    await whenEveryListIsRead(queryClient);
    const arrival = deferred<null>();
    network.restore();
    network = stubFetch(async (request) => {
      const answer = await server.answer(request);
      await arrival.promise;
      return answer;
    });
    server.songs = server.songs.map((song) => ({ ...song, notes: 'from another member' }));
    const readCount = server.reads.length;
    const reading = queryClient.refetchQueries({ queryKey: bandListKey('songs') });
    await vi.waitFor(() => expect(server.reads).toHaveLength(readCount + 1));
    const answer = { id: 'song-1', spotifyTrackId: 'track-1' };
    server.songs = server.songs.map((song) =>
      song.id === answer.id ? { ...song, ...answer } : song,
    );
    await opened.rowsByName.get('songs')?.mergeAnswered([answer]);
    arrival.resolve(null);
    await reading;
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(opened.collections.songs.get('song-1')).toMatchObject({
      ...answer,
      notes: 'from another member',
    });
  });

  it('leave nothing behind when they close', async () => {
    const queryClient = createBandClient();
    opened = startBandCollections(queryClient, ignoreStreaksUnread);
    await whenEveryListIsRead(queryClient);
    opened.close();
    opened = null;
    expect(queryClient.getQueryCache().getAll()).toEqual([]);
  });

  it('keep the friends of the concert of the day until midnight in Paris, then drop them with no network', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-25T22:59:00.000Z') });
    server.answers['/api/sessions'] = {
      sessions: [
        buildConcert('today', '2026-12-25T19:00:00.000Z'),
        buildConcert('later', '2027-01-20T19:00:00.000Z'),
      ],
    };
    server.answers[registrationsPath('today')] = {
      registrations: [{ id: 'friend-1', firstName: 'Zoe', email: 'zoe@example.com' }],
    };
    const first = createBandClient();
    opened = startBandCollections(first, ignoreStreaksUnread);
    await whenEveryListIsRead(first);
    expect(opened.collections.registrations.toArray.map(({ id }) => id)).toEqual(['friend-1']);
    const onDisk = dehydrate(first);
    opened.close();
    server.isCut = true;

    const sameEvening = createBandClient();
    hydrate(sameEvening, onDisk);
    opened = startBandCollections(sameEvening, ignoreStreaksUnread);
    expect(opened.collections.registrations.size).toBe(1);
    opened.close();

    vi.setSystemTime(new Date('2026-12-25T23:01:00.000Z'));
    const dayAfter = createBandClient();
    hydrate(dayAfter, onDisk);
    opened = startBandCollections(dayAfter, ignoreStreaksUnread);
    expect(opened.collections.registrations.size).toBe(0);
    expect(JSON.stringify(dehydrate(dayAfter))).not.toContain('zoe@example.com');
  });

  it('read the friends of another concert once it becomes the next one', async () => {
    server.answers['/api/sessions'] = {
      sessions: [buildConcert('far', '2099-06-20T19:00:00.000Z')],
    };
    server.answers[registrationsPath('far')] = { registrations: [{ id: 'of-far' }] };
    server.answers[registrationsPath('near')] = { registrations: [{ id: 'of-near' }] };
    const queryClient = createBandClient();
    const { collections } = (opened = startBandCollections(queryClient, ignoreStreaksUnread));
    await whenEveryListIsRead(queryClient);
    expect(collections.registrations.toArray.map(({ id }) => id)).toEqual(['of-far']);
    server.answers['/api/sessions'] = {
      sessions: [
        buildConcert('far', '2099-06-20T19:00:00.000Z'),
        buildConcert('near', '2099-01-20T19:00:00.000Z'),
      ],
    };
    await queryClient.invalidateQueries({ queryKey: bandListKey('sessions') });
    await vi.waitFor(() =>
      expect(collections.registrations.toArray.map(({ id }) => id)).toEqual(['of-near']),
    );
    expect(queryClient.getQueryData(REGISTRATIONS)).toMatchObject({ sessionId: 'near' });
  });

  it('read the friends of the following concert once the next one, held on the disk, is deleted', async () => {
    const following = buildConcert('far', '2099-06-20T19:00:00.000Z');
    const next = buildConcert('near', '2099-01-20T19:00:00.000Z');
    server.answers[registrationsPath('far')] = { registrations: [{ id: 'of-far' }] };
    server.answers[registrationsPath('near')] = { registrations: [{ id: 'of-near' }] };
    const queryClient = createBandClient();
    server.answers['/api/sessions'] = { sessions: [following, next] };
    queryClient.setQueryData(bandListKey('sessions'), { etag: null, rows: [following, next] });
    const { collections } = (opened = startBandCollections(queryClient, ignoreStreaksUnread));
    await whenEveryListIsRead(queryClient);
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(collections.registrations.toArray.map(({ id }) => id)).toEqual(['of-near']);
    server.answers['/api/sessions'] = { sessions: [following] };
    await queryClient.invalidateQueries({ queryKey: bandListKey('sessions') });
    await vi.waitFor(() =>
      expect(collections.registrations.toArray.map(({ id }) => id)).toEqual(['of-far']),
    );
  });
});
