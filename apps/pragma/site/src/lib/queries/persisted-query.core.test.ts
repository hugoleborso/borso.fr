import { dehydrate, QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import {
  fillKeptSongs,
  isQueryKeyPersisted,
  isQueryPersisted,
  reopenKeptReads,
} from './persisted-query.core';
import { concertRegistrationKeys } from './concert-registrations.queries';
import { songKeys } from './songs.queries';

// @FollowsBlueprint test-pure-unit
describe('isQueryKeyPersisted', () => {
  it('keeps a song preview address off the phone, since it expires', () => {
    expect(isQueryKeyPersisted(songKeys.preview('song-1'))).toBe(false);
  });

  it('keeps the check of a remembered registration off the phone, so each visit asks again', () => {
    expect(isQueryKeyPersisted(concertRegistrationKeys.remembered('registration-1'))).toBe(false);
    expect(isQueryKeyPersisted(concertRegistrationKeys.upcoming())).toBe(true);
  });

  it('keeps every other song read', () => {
    expect(isQueryKeyPersisted(songKeys.byId('song-1'))).toBe(true);
    expect(isQueryKeyPersisted(songKeys.list())).toBe(true);
    expect(isQueryKeyPersisted(['setlists', 'preview', 'x'])).toBe(true);
  });
});

describe('isQueryPersisted', () => {
  it('saves a successful read and never a preview or an unfinished one', () => {
    const client = new QueryClient();
    client.setQueryData(songKeys.list(), { songs: [] });
    client.setQueryData(songKeys.preview('song-1'), { previewUrl: null });
    const cache = client.getQueryCache();
    const pending = cache.build(client, { queryKey: songKeys.byId('song-2') });
    expect(isQueryPersisted(cache.build(client, { queryKey: songKeys.list() }))).toBe(true);
    expect(isQueryPersisted(cache.build(client, { queryKey: songKeys.preview('song-1') }))).toBe(
      false,
    );
    expect(isQueryPersisted(pending)).toBe(false);
  });

  it('keeps the copy of a read that failed, so a cut in a concert hall erases nothing', async () => {
    const client = new QueryClient();
    client.setQueryData(songKeys.list(), { songs: [] });
    await client
      .query({
        queryKey: songKeys.list(),
        queryFn: () => Promise.reject(new Error('cut')),
        retry: false,
      })
      .catch(() => undefined);
    const failed = client.getQueryCache().build(client, { queryKey: songKeys.list() });
    expect(failed.state.status).toBe('error');
    expect(isQueryPersisted(failed)).toBe(true);
  });
});

async function keepReads(build: string) {
  const client = new QueryClient();
  client.setQueryData(songKeys.list(), { songs: ['read'] });
  client.setQueryData(songKeys.byId('cut'), { song: 'cut' });
  await client
    .query({
      queryKey: songKeys.byId('cut'),
      queryFn: () => Promise.reject(new Error('cut')),
      retry: false,
    })
    .catch(() => undefined);
  const clientState = dehydrate(client, { shouldDehydrateQuery: isQueryPersisted });
  return reopenKeptReads({ timestamp: 7, buster: 'build-1', clientState }, build);
}

describe('fillKeptSongs', () => {
  const OLD_SONG = { id: 'song-1', title: 'Zombie' };
  const FILLED_SONG = { ...OLD_SONG, sourceTracks: [] };
  const MASHUP = { id: 'song-2', sourceTracks: [{ title: 'Thunderstruck' }] };

  it('gives no source track to a song kept before songs had them, and keeps the others', () => {
    const list = { queryKey: songKeys.list(), state: { data: { songs: [OLD_SONG, MASHUP] } } };
    expect(fillKeptSongs(list)).toEqual({ songs: [FILLED_SONG, MASHUP] });
    const one = { queryKey: songKeys.byId('song-1'), state: { data: { song: OLD_SONG } } };
    expect(fillKeptSongs(one)).toEqual({ song: FILLED_SONG });
  });

  it('leaves every other read as it was kept', () => {
    const hits = { hits: [OLD_SONG] };
    expect(fillKeptSongs({ queryKey: songKeys.search('zombie'), state: { data: hits } })).toBe(
      hits,
    );
    const elsewhere = { songs: [OLD_SONG] };
    expect(fillKeptSongs({ queryKey: ['sessions'], state: { data: elsewhere } })).toBe(elsewhere);
  });

  it('fills the songs of the reads the phone reopens', () => {
    const client = new QueryClient();
    client.setQueryData(songKeys.list(), { songs: [OLD_SONG] });
    const kept = { timestamp: 7, buster: 'build-1', clientState: dehydrate(client) };
    const [reopened] = reopenKeptReads(kept, 'build-2').clientState.queries;
    expect(reopened?.state.data).toEqual({ songs: [FILLED_SONG] });
  });
});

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
});
