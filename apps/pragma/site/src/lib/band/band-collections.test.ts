// @vitest-environment jsdom
import { BAND_COLLECTION_NAMES } from '@domain/read-group.core';
import { dehydrate, hydrate } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type FetchStub, stubFetch } from '../queries/queries.test-utils';
import { createBandClient } from './band.test-utils';
import { FakeBandServer } from './fake-band-server.test-utils';
import { type OpenedCollections, startBandCollections } from './band-collections.setup';
import { bandListKey } from './band-lists.core';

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
    vi.useRealTimers();
  });

  it('are one for each name the read routes are filed under, and no other', async () => {
    const queryClient = createBandClient();
    opened = startBandCollections(queryClient);
    expect(Object.keys(opened.collections).toSorted()).toEqual(
      [...BAND_COLLECTION_NAMES].toSorted(),
    );
    expect([...opened.rowsByName.keys()].toSorted()).toEqual([...BAND_COLLECTION_NAMES].toSorted());
    await whenEveryListIsRead(queryClient);
    expect(opened.collections.songs.toArray.map(({ title }) => title)).toEqual(['Creep', 'Maniac']);
  });

  it('show the rows of the disk before any request, and read them again', async () => {
    const first = createBandClient();
    opened = startBandCollections(first);
    await whenEveryListIsRead(first);
    const onDisk = dehydrate(first);
    opened.close();
    server.isCut = true;
    network.calls.length = 0;
    const second = createBandClient();
    hydrate(second, onDisk);
    opened = startBandCollections(second);
    expect(opened.collections.songs.size).toBe(2);
    expect(network.calls).toHaveLength(0);
    server.isCut = false;
    await vi.waitFor(() => expect(network.calls.length).toBeGreaterThan(0));
  });

  it('spare a list that did not change, and read whole a list written meanwhile', async () => {
    const queryClient = createBandClient();
    opened = startBandCollections(queryClient);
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
    );
    expect(opened.collections.songs.get('song-1')?.title).toBe('Karma');
    await queryClient.refetchQueries({ queryKey: bandListKey('songs') });
    expect(server.reads.at(-1)?.headers.get('if-none-match')).toBeNull();
    expect(opened.collections.songs.get('song-1')?.title).toBe('Creep');
  });

  it('leave nothing behind when they close', async () => {
    const queryClient = createBandClient();
    opened = startBandCollections(queryClient);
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
    opened = startBandCollections(first);
    await whenEveryListIsRead(first);
    expect(opened.collections.registrations.toArray.map(({ id }) => id)).toEqual(['friend-1']);
    const onDisk = dehydrate(first);
    opened.close();
    server.isCut = true;

    const sameEvening = createBandClient();
    hydrate(sameEvening, onDisk);
    opened = startBandCollections(sameEvening);
    expect(opened.collections.registrations.size).toBe(1);
    opened.close();

    vi.setSystemTime(new Date('2026-12-25T23:01:00.000Z'));
    const dayAfter = createBandClient();
    hydrate(dayAfter, onDisk);
    opened = startBandCollections(dayAfter);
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
    const { collections } = (opened = startBandCollections(queryClient));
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
});
