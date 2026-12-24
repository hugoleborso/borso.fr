import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { isQueryKeyPersisted, isQueryPersisted, serializeCache } from './persisted-query.core';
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
});

// @FollowsBlueprint test-pure-unit
describe('serializeCache', () => {
  it.each([
    [0, false, false],
    [1, false, true],
    [0, true, true],
  ])(
    'with %i pending write, saves an entry whose staleness is %s as %s',
    (pendingWriteCount, isInvalidated, saved) => {
      const cache = {
        buster: 'v1',
        clientState: {
          mutations: [],
          queries: [{ queryHash: 'tasks', state: { isInvalidated, data: 1 } }],
        },
      };

      expect(JSON.parse(serializeCache(cache, pendingWriteCount))).toEqual({
        buster: 'v1',
        clientState: {
          mutations: [],
          queries: [{ queryHash: 'tasks', state: { isInvalidated: saved, data: 1 } }],
        },
      });
    },
  );
});
