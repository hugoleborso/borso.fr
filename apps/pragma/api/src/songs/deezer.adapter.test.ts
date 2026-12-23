/**
 * @vitest-environment node
 */

// @FollowsBlueprint test-node-adapter

import { describe, expect, it, vi } from 'vitest';
import { DEEZER_QUOTA_ERROR_CODE } from './deezer.core';
import FIXTURE from './__fixtures__/deezer-sample.json';
import {
  type ExternalFetcher,
  type ExternalSearchState,
  readDeezerTrack,
  readDeezerTrackPreview,
  searchExternal,
} from './deezer.adapter';
import type { ExternalSearchCacheEntry } from './deezer.core';
import { runInWideEvent } from '../helpers/observability/wide-event.adapter';

const CACHE_TTL_MS = 60_000;
const RATE_FLOOR_MS = 100;

function freshState(lastCallAt = 0): ExternalSearchState {
  return { cache: new Map<string, ExternalSearchCacheEntry>(), lastCallAt };
}

function respondWith(body: unknown, status = 200): ExternalFetcher {
  return () => Promise.resolve(new Response(JSON.stringify(body), { status }));
}

async function readEventOf(work: () => Promise<unknown>): Promise<unknown> {
  const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  await runInWideEvent({}, work);
  const line = String(write.mock.calls[0]?.[0]);
  write.mockRestore();
  const writtenEvent: unknown = JSON.parse(line);
  return writtenEvent;
}

describe('searchExternal', () => {
  it('records the call and its status, then the cached answer, on the wide event', async () => {
    const options = { fetcher: respondWith(FIXTURE), now: () => 0, state: freshState() };
    const asked = await readEventOf(() => searchExternal('Get Lucky', options));
    const cached = await readEventOf(() => searchExternal('Get Lucky', options));

    expect(asked).toMatchObject({
      'deezer.calls': 1,
      'deezer.status_code': 200,
      'deezer.is_cached': false,
    });
    expect(cached).toMatchObject({ 'deezer.is_cached': true });
    expect(cached).not.toHaveProperty(['deezer.calls']);
  });

  it('asks nothing of the service when the query is blank', async () => {
    const fetcher = vi.fn(respondWith(FIXTURE));
    const hits = await searchExternal('   ', { fetcher, now: () => 0, state: freshState() });
    expect(hits).toEqual({ kind: 'ok', hits: [] });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('carries the query and the widened limit in the URL', async () => {
    const fetcher = vi.fn(respondWith(FIXTURE));
    await searchExternal('Get Lucky', { fetcher, now: () => 0, state: freshState() });
    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(url).toContain('api.deezer.com/search');
    expect(url).toContain('q=Get%20Lucky');
    expect(url).toContain('limit=25');
    expect(init?.headers).toMatchObject({ Accept: 'application/json' });
  });

  it('treats the error object Deezer answers an unusable query with as no results', async () => {
    const hits = await searchExternal('Get Lucky', {
      fetcher: respondWith({ error: { type: 'Exception', message: 'invalid' } }),
      now: () => 0,
      state: freshState(),
    });
    expect(hits).toEqual({ kind: 'ok', hits: [] });
  });

  it('returns the ranked hits the payload maps to', async () => {
    const hits = await searchExternal('Get Lucky', {
      fetcher: respondWith(FIXTURE),
      now: () => 0,
      state: freshState(),
    });
    expect(hits.kind).toBe('ok');
    expect(hits.kind === 'ok' ? hits.hits[0]?.title : null).toBe('Get Lucky');
  });

  it('answers a repeated query from the cache rather than the service', async () => {
    const fetcher = vi.fn(respondWith(FIXTURE));
    const state = freshState();
    const first = await searchExternal('Get Lucky', { fetcher, now: () => 0, state });
    const second = await searchExternal('GET LUCKY', { fetcher, now: () => 0, state });
    expect(second).toEqual(first);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('keys the cache by the lowercased query, so any casing finds the same entry', async () => {
    const state = freshState();
    await searchExternal('Get Lucky', { fetcher: respondWith(FIXTURE), now: () => 0, state });
    expect([...state.cache.keys()]).toEqual(['get lucky']);
  });

  it('asks again once the cached answer has aged past its lifetime', async () => {
    const fetcher = vi.fn(respondWith(FIXTURE));
    const state = freshState();
    let clock = 0;
    const now = (): number => clock;
    await searchExternal('Get Lucky', { fetcher, now, state });
    clock = CACHE_TTL_MS + 1;
    await searchExternal('Get Lucky', { fetcher, now, state });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('holds the call back for exactly the rest of the floor', async () => {
    vi.useFakeTimers();
    try {
      const fetcher = vi.fn(respondWith(FIXTURE));
      const state = freshState(RATE_FLOOR_MS - 1);
      const pending = searchExternal('Get Lucky', { fetcher, now: () => RATE_FLOOR_MS, state });
      await vi.advanceTimersByTimeAsync(0);
      expect(fetcher).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(RATE_FLOOR_MS - 2);
      expect(fetcher).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      await pending;
      expect(fetcher).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('schedules no wait at all once the floor has elapsed', async () => {
    vi.useFakeTimers();
    const scheduleWait = vi.spyOn(globalThis, 'setTimeout');
    try {
      const fetcher = vi.fn(respondWith(FIXTURE));
      const state = freshState(0);
      const pending = searchExternal('Get Lucky', { fetcher, now: () => RATE_FLOOR_MS, state });
      await vi.advanceTimersByTimeAsync(0);
      expect(scheduleWait).not.toHaveBeenCalled();
      expect(fetcher).toHaveBeenCalledTimes(1);
      await pending;
    } finally {
      scheduleWait.mockRestore();
      vi.useRealTimers();
    }
  });

  it('treats a refusal as no results rather than an error the caller must handle', async () => {
    const hits = await searchExternal('Get Lucky', {
      fetcher: respondWith(FIXTURE, 503),
      now: () => 0,
      state: freshState(),
    });
    expect(hits).toEqual({ kind: 'unavailable' });
  });

  it('falls back to its own cache and clock when the caller names neither', async () => {
    const fetcher = vi.fn(respondWith(FIXTURE));
    const hits = await searchExternal('Get Lucky', { fetcher });
    expect(hits.kind).toBe('ok');
  });

  it('falls back to the platform fetch when the caller names no fetcher', async () => {
    const platformFetch = vi.fn(respondWith(FIXTURE));
    vi.stubGlobal('fetch', platformFetch);
    try {
      const hits = await searchExternal('Around The World', { now: () => 0, state: freshState() });
      expect(platformFetch).toHaveBeenCalledTimes(1);
      expect(hits.kind).toBe('ok');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('the refusals a search has to tell apart', () => {
  it('reports a refused transport as unavailable rather than as an empty result list', async () => {
    const outcome = await searchExternal('Get Lucky', {
      fetcher: respondWith(FIXTURE, 503),
      now: () => 0,
      state: freshState(),
    });
    expect(outcome).toEqual({ kind: 'unavailable' });
  });

  it('reports a quota refusal stated inside a 200 as unavailable, because it is one', async () => {
    const outcome = await searchExternal('Get Lucky', {
      fetcher: respondWith({ error: { type: 'Exception', code: DEEZER_QUOTA_ERROR_CODE } }),
      now: () => 0,
      state: freshState(),
    });
    expect(outcome).toEqual({ kind: 'unavailable' });
  });
});

describe('readDeezerTrack', () => {
  const A_TRACK = {
    id: 3135556,
    title: 'Harder, Better, Faster, Stronger',
    artist: { name: 'Daft Punk' },
  };

  it('reads the one track the visitor picked, so the write never trusts the browser', async () => {
    const fetcher = vi.fn(respondWith(A_TRACK));
    const outcome = await readDeezerTrack('3135556', {
      fetcher,
      now: () => 0,
      state: freshState(),
    });
    expect(fetcher.mock.calls[0]?.[0]).toContain('/track/3135556');
    expect(outcome).toEqual({
      kind: 'ok',
      track: expect.objectContaining({ deezerTrackId: '3135556' }),
    });
  });

  it('reads an unknown track as unknown, though the provider answered 200', async () => {
    const outcome = await readDeezerTrack('1', {
      fetcher: respondWith({ error: { type: 'DataException', code: 800 } }),
      now: () => 0,
      state: freshState(),
    });
    expect(outcome).toEqual({ kind: 'unknown' });
  });

  it('tells a quota refusal apart from an unknown track, though both arrive as a 200', async () => {
    const outcome = await readDeezerTrack('3135556', {
      fetcher: respondWith({ error: { type: 'Exception', code: DEEZER_QUOTA_ERROR_CODE } }),
      now: () => 0,
      state: freshState(),
    });
    expect(outcome).toEqual({ kind: 'unavailable' });
  });

  it('reports a refused transport as unavailable', async () => {
    const outcome = await readDeezerTrack('3135556', {
      fetcher: respondWith(A_TRACK, 503),
      now: () => 0,
      state: freshState(),
    });
    expect(outcome).toEqual({ kind: 'unavailable' });
  });

  it('falls back to its own state, clock and fetch when the caller names none', async () => {
    const platformFetch = vi.fn(respondWith(A_TRACK));
    vi.stubGlobal('fetch', platformFetch);
    try {
      const outcome = await readDeezerTrack('3135556');
      expect(platformFetch).toHaveBeenCalledTimes(1);
      expect(outcome.kind).toBe('ok');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('readDeezerTrackPreview', () => {
  const PREVIEW_URL = 'https://cdnt-preview.dzcdn.net/api/1/1/c/8/a/0/c8a6.mp3?hdnea=exp=1';

  it('asks the track route for a fresh preview, since the address it signs expires', async () => {
    const fetcher = vi.fn(respondWith({ id: 3135556, preview: PREVIEW_URL }));
    const state = freshState();
    const outcome = await readDeezerTrackPreview('3135556', { fetcher, now: () => 7, state });
    expect(fetcher.mock.calls[0]?.[0]).toBe('https://api.deezer.com/track/3135556');
    expect(state.lastCallAt).toBe(7);
    expect(outcome).toEqual({ kind: 'ok', previewUrl: PREVIEW_URL });
  });

  it('reads an unknown track as a track with no preview', async () => {
    const outcome = await readDeezerTrackPreview('1', {
      fetcher: respondWith({ error: { type: 'DataException', code: 800 } }),
      now: () => 0,
      state: freshState(),
    });
    expect(outcome).toEqual({ kind: 'ok', previewUrl: null });
  });

  it('reports a quota refusal stated inside a 200 as unavailable', async () => {
    const outcome = await readDeezerTrackPreview('3135556', {
      fetcher: respondWith({ error: { type: 'Exception', code: DEEZER_QUOTA_ERROR_CODE } }),
      now: () => 0,
      state: freshState(),
    });
    expect(outcome).toEqual({ kind: 'unavailable' });
  });

  it('falls back to its own state, clock and fetch when the caller names none', async () => {
    const platformFetch = vi.fn(respondWith({ id: 3135556, preview: PREVIEW_URL }));
    vi.stubGlobal('fetch', platformFetch);
    try {
      const outcome = await readDeezerTrackPreview('3135556');
      expect(platformFetch).toHaveBeenCalledTimes(1);
      expect(outcome).toEqual({ kind: 'ok', previewUrl: PREVIEW_URL });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
