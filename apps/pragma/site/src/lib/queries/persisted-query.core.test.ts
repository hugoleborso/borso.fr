import { BAND_COLLECTION_NAMES } from '@domain/read-group.core';
import { dehydrate, QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { bandListKey, fillFieldsAddedSince } from '../band/band-lists.core';
import { authKeys } from './auth.queries';
import {
  fillKeptRows,
  isQueryKeyPersisted,
  isQueryPersisted,
  OTHER_READS_MAX_AGE_MS,
  type Reopening,
  reopenKeptReads,
  type SignedClient,
  signKeptReads,
} from './persisted-query.core';
import { concertRegistrationKeys } from './concert-registrations.queries';
import { songKeys } from './songs.queries';

const SONGS_READ = [...songKeys.all, 'list'] as const;
const songRead = (id: string) => [...songKeys.all, 'byId', id] as const;

const DAY_MS = 86_400_000;

// @FollowsBlueprint test-pure-unit
describe('isQueryKeyPersisted', () => {
  it('keeps a song preview address off the phone, since it expires', () => {
    expect(isQueryKeyPersisted(songKeys.preview('song-1'))).toBe(false);
  });

  it('keeps the check of a remembered registration off the phone, so each visit asks again', () => {
    expect(isQueryKeyPersisted(concertRegistrationKeys.remembered('registration-1'))).toBe(false);
    expect(isQueryKeyPersisted(concertRegistrationKeys.ofAnotherConcert('concert-0'))).toBe(false);
    expect(isQueryKeyPersisted(concertRegistrationKeys.upcoming())).toBe(true);
  });

  it('keeps every other song read', () => {
    expect(isQueryKeyPersisted(songRead('song-1'))).toBe(true);
    expect(isQueryKeyPersisted(SONGS_READ)).toBe(true);
    expect(isQueryKeyPersisted(['setlists', 'preview', 'x'])).toBe(true);
  });
});

describe('isQueryPersisted', () => {
  it('saves a successful read and never a preview or an unfinished one', () => {
    const client = new QueryClient();
    client.setQueryData(SONGS_READ, { songs: [] });
    client.setQueryData(songKeys.preview('song-1'), { previewUrl: null });
    const cache = client.getQueryCache();
    const pending = cache.build(client, { queryKey: songRead('song-2') });
    expect(isQueryPersisted(cache.build(client, { queryKey: SONGS_READ }))).toBe(true);
    expect(isQueryPersisted(cache.build(client, { queryKey: songKeys.preview('song-1') }))).toBe(
      false,
    );
    expect(isQueryPersisted(pending)).toBe(false);
  });

  it('keeps the copy of a read that failed, so a cut in a concert hall erases nothing', async () => {
    const client = new QueryClient();
    client.setQueryData(SONGS_READ, { songs: [] });
    await client
      .query({
        queryKey: SONGS_READ,
        queryFn: () => Promise.reject(new Error('cut')),
        retry: false,
      })
      .catch(() => undefined);
    const failed = client.getQueryCache().build(client, { queryKey: SONGS_READ });
    expect(failed.state.status).toBe('error');
    expect(isQueryPersisted(failed)).toBe(true);
  });
});

function reopenIn(build: string, unreadableRoot?: string): Reopening {
  return {
    build,
    now: Date.now(),
    describe: () => ({}),
    isReadable: ({ queryKey }) => queryKey[0] !== unreadableRoot,
  };
}

async function keepReads(build: string) {
  const client = new QueryClient();
  client.setQueryData(SONGS_READ, { songs: ['read'] });
  client.setQueryData(songRead('cut'), { song: 'cut' });
  await client
    .query({
      queryKey: songRead('cut'),
      queryFn: () => Promise.reject(new Error('cut')),
      retry: false,
    })
    .catch(() => undefined);
  const clientState = dehydrate(client, { shouldDehydrateQuery: isQueryPersisted });
  return reopenKeptReads({ timestamp: 7, buster: 'build-1', clientState }, reopenIn(build));
}

describe('fillKeptRows', () => {
  const OLD_SONG = { id: 'song-1', title: 'Zombie' };
  const FILLED_SONG = { ...OLD_SONG, sourceTracks: [] };
  const MASHUP = { id: 'song-2', sourceTracks: [{ title: 'Thunderstruck' }] };
  const SONGS_LIST = bandListKey('songs');

  it('gives no source track to a song kept before songs had them, and keeps the others', () => {
    const kept = { etag: '"songs-1"', rows: [OLD_SONG, MASHUP] };
    expect(fillKeptRows({ queryKey: SONGS_LIST, state: { data: kept } })).toEqual({
      etag: '"songs-1"',
      rows: [FILLED_SONG, MASHUP],
    });
  });

  it('leaves every other read as it was kept', () => {
    const hits = { hits: [OLD_SONG] };
    expect(fillKeptRows({ queryKey: songKeys.search('zombie'), state: { data: hits } })).toBe(hits);
    const rowsElsewhere = { rows: [OLD_SONG] };
    expect(
      fillKeptRows({ queryKey: songKeys.search('zombie'), state: { data: rowsElsewhere } }),
    ).toBe(rowsElsewhere);
    const elsewhere = { etag: null, rows: [OLD_SONG] };
    expect(fillKeptRows({ queryKey: bandListKey('tasks'), state: { data: elsewhere } })).toEqual(
      elsewhere,
    );
    expect(fillKeptRows({ queryKey: SONGS_LIST, state: { data: 'unreadable' } })).toBe(
      'unreadable',
    );
  });

  it.each(BAND_COLLECTION_NAMES)(
    'fills a row of %s the phone reopens with every field its list gained since',
    (name) => {
      const client = new QueryClient();
      client.setQueryData(bandListKey(name), { etag: null, rows: [{ id: 'kept' }] });
      const kept = { timestamp: 7, buster: 'build-1', clientState: dehydrate(client) };
      const [reopened] = reopenKeptReads(kept, reopenIn('build-2')).clientState.queries;
      expect(reopened?.state.data).toEqual({
        etag: null,
        rows: [fillFieldsAddedSince(name, { id: 'kept' })],
      });
    },
  );

  it('fills the songs of the list the phone reopens', () => {
    const client = new QueryClient();
    client.setQueryData(SONGS_LIST, { etag: null, rows: [OLD_SONG] });
    const kept = { timestamp: 7, buster: 'build-1', clientState: dehydrate(client) };
    const [reopened] = reopenKeptReads(kept, reopenIn('build-2')).clientState.queries;
    expect(reopened?.state.data).toEqual({ etag: null, rows: [FILLED_SONG] });
  });
});

function isPasskeyKept(kept: SignedClient, answers: Readonly<Record<string, string>>): boolean {
  const reopened = reopenKeptReads(kept, {
    ...reopenIn('build-2', 'me'),
    describe: (root) => (root === 'me' ? answers : {}),
  });
  return reopened.clientState.queries.some(({ queryKey }) => queryKey[1] === 'passkeys');
}

describe('reopenKeptReads', () => {
  it('opens a failed read on its copy, to be read again', async () => {
    const reopened = await keepReads('build-1');
    expect(reopened).toMatchObject({ timestamp: 7, buster: 'build-1' });
    expect(reopened.clientState.queries.map(({ state }) => state)).toMatchObject([
      { status: 'success', isInvalidated: false, data: { songs: ['read'] } },
      {
        status: 'success',
        error: null,
        errorUpdateCount: 0,
        isInvalidated: true,
        data: { song: 'cut' },
      },
    ]);
  });

  it('opens what an earlier version kept, all to be read again', async () => {
    const reopened = await keepReads('build-2');
    expect(reopened.buster).toBe('build-2');
    expect(reopened.clientState.queries.map(({ state }) => state.isInvalidated)).toEqual([
      true,
      true,
    ]);
  });

  it('reads again what an earlier version kept in a shape this one does not read, and erases nothing else', () => {
    const client = new QueryClient();
    client.setQueryData(bandListKey('songs'), { etag: null, rows: [] });
    client.setQueryData(authKeys.session(), { authenticated: true });
    client.setQueryData(concertRegistrationKeys.upcoming(), { concerts: [] });
    client.setQueryData(['free-slots'], { openSlots: [] });
    const kept = signKeptReads(
      { timestamp: 7, buster: 'build-1', clientState: dehydrate(client) },
      () => ({ 'GET /api/free-slots': 'of build-1' }),
    );
    const listKept = (build: string) =>
      reopenKeptReads(kept, reopenIn(build, 'free-slots')).clientState.queries.map(
        ({ queryKey }) => queryKey,
      );
    const readable = [bandListKey('songs'), authKeys.session(), concertRegistrationKeys.upcoming()];
    expect(listKept('build-2')).toEqual(readable);
    expect(listKept('build-1')).toEqual([...readable, ['free-slots']]);
  });

  describe('a read that holds a part of its answer', () => {
    const PASSKEYS = ['me', 'passkeys'];
    const ROUTE = 'GET /api/me/passkeys';
    const client = new QueryClient();
    client.setQueryData(PASSKEYS, [{ id: 'iphone' }]);
    client.setQueryData(bandListKey('me'), { etag: null, rows: [] });
    client.setQueryData(bandListKey('setlists'), { etag: null, rows: [] });
    client.setQueryData(['free-slots'], {});
    const unsigned = { timestamp: 7, buster: 'build-1', clientState: dehydrate(client) };
    const answersOfMe: Readonly<Record<string, string>> = { [ROUTE]: 'list' };
    const sign = (): SignedClient =>
      signKeptReads(unsigned, (root) => (root === 'me' ? answersOfMe : {}));

    it('is signed with the answers of its root, and the lists of the band are not', () => {
      expect(sign()).toEqual({
        ...unsigned,
        answersByRoot: { me: { [ROUTE]: 'list' }, 'free-slots': {} },
      });
    });

    it('stays when no answer it reads changed, even beside a new route', () => {
      expect(isPasskeyKept(sign(), { [ROUTE]: 'list', 'GET /api/me/feeds': 'new' })).toBe(true);
    });

    it('is read again once one of its answers changed or left', () => {
      expect(isPasskeyKept(sign(), { [ROUTE]: 'other list' })).toBe(false);
      expect(isPasskeyKept(sign(), {})).toBe(false);
    });

    it('stays when the copy comes from a version that signed nothing, or not its root', () => {
      expect(isPasskeyKept(unsigned, { [ROUTE]: 'other list' })).toBe(true);
      expect(isPasskeyKept({ ...sign(), answersByRoot: {} }, { [ROUTE]: 'list' })).toBe(true);
    });
  });

  it('keeps the lists of the band and the session until sign-out, and any other read seven days', () => {
    const client = new QueryClient();
    const now = Date.now();
    const readAt = (age: number) => ({ updatedAt: now - age });
    client.setQueryData(bandListKey('songs'), { etag: null, rows: [] }, readAt(400 * DAY_MS));
    client.setQueryData(authKeys.session(), { authenticated: true }, readAt(400 * DAY_MS));
    client.setQueryData(concertRegistrationKeys.upcoming(), {}, readAt(OTHER_READS_MAX_AGE_MS));
    client.setQueryData(songRead('old'), {}, readAt(8 * DAY_MS));
    const clientState = dehydrate(client);
    const reopened = reopenKeptReads(
      { timestamp: 7, buster: 'a', clientState },
      { ...reopenIn('a'), now },
    );
    expect(reopened.clientState.queries.map(({ queryKey }) => queryKey)).toEqual([
      bandListKey('songs'),
      authKeys.session(),
      concertRegistrationKeys.upcoming(),
    ]);
  });
});
