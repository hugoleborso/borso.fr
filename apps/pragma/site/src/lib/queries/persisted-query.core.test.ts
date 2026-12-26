import { dehydrate, QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { bandListKey } from '../band/band-lists.core';
import { authKeys } from './auth.queries';
import {
  isQueryKeyPersisted,
  isQueryPersisted,
  OTHER_READS_MAX_AGE_MS,
  reopenKeptReads,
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
  return reopenKeptReads({ timestamp: 7, buster: 'build-1', clientState }, build, Date.now());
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

  it('keeps the lists of the band and the session until sign-out, and any other read seven days', () => {
    const client = new QueryClient();
    const now = Date.now();
    const readAt = (age: number) => ({ updatedAt: now - age });
    client.setQueryData(bandListKey('songs'), { etag: null, rows: [] }, readAt(400 * DAY_MS));
    client.setQueryData(authKeys.session(), { authenticated: true }, readAt(400 * DAY_MS));
    client.setQueryData(concertRegistrationKeys.upcoming(), {}, readAt(OTHER_READS_MAX_AGE_MS));
    client.setQueryData(songRead('old'), {}, readAt(8 * DAY_MS));
    const clientState = dehydrate(client);
    const reopened = reopenKeptReads({ timestamp: 7, buster: 'a', clientState }, 'a', now);
    expect(reopened.clientState.queries.map(({ queryKey }) => queryKey)).toEqual([
      bandListKey('songs'),
      authKeys.session(),
      concertRegistrationKeys.upcoming(),
    ]);
  });
});
