// @vitest-environment jsdom
import { type MutationState, QueryObserver } from '@tanstack/react-query';
import {
  persistQueryClientRestore,
  persistQueryClientSave,
} from '@tanstack/react-query-persist-client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api.client';
import { ABSENCE_DELAY_MS } from './member-presence.adapter';
import { bandRowsStorage } from './band/band-rows.adapter';
import { bandListKey } from './band/band-lists.core';
import { readBandStatus, startBand, stopBand } from './band/band.setup';
import { seedBandList } from './band/band-start.test-utils';
import { noteLastSync, readLastSync } from './band/last-sync.adapter';
import { createFakeRecordDatabase } from './fake-record-database.test-utils';
import { NetworkDropError } from './read-batch.core';
import { authKeys, type SessionProbeResult } from './queries/auth.queries';
import { concertRegistrationKeys } from './queries/concert-registrations.queries';
import { meKeys } from './queries/me.queries';
import { songKeys } from './queries/songs.queries';
import {
  queryCachePersistOptions,
  queryClient,
  readAgainWhenMemberReturns,
} from './query-client.setup';
import {
  hasSessionMarker,
  rememberSessionMarker,
  rememberSessionMember,
} from './session-marker.adapter';

const SETLISTS = bandListKey('setlists');
const SONGS_READ = [...songKeys.all, 'list'] as const;
const songRead = (id: string) => [...songKeys.all, 'byId', id] as const;

function answerWith(status: number, body: unknown): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status }))),
  );
}

const PERSISTED_CACHE_KEY = 'pragma.query-cache';
const DAY_MS = 24 * 60 * 60 * 1000;

const PAUSED_WRITE: MutationState = {
  context: undefined,
  data: undefined,
  error: null,
  failureCount: 0,
  failureReason: null,
  isPaused: true,
  status: 'pending',
  variables: undefined,
  submittedAt: 0,
};

function sessionProbe(): SessionProbeResult | undefined {
  return queryClient.getQueryData<SessionProbeResult>(authKeys.session());
}

beforeAll(async () => {
  vi.stubGlobal('indexedDB', createFakeRecordDatabase('key'));
  await bandRowsStorage.getItem(PERSISTED_CACHE_KEY);
  readAgainWhenMemberReturns();
});

describe('an optimistic write the server refuses', () => {
  const NUMBERS = ['numbers'];

  function write(added: number) {
    return queryClient.getMutationCache().build(queryClient, {
      mutationFn: async () => await Promise.reject(new Error('refused')),
      onMutate: () => {
        const before = queryClient.getQueryData<number[]>(NUMBERS);
        queryClient.setQueryData(NUMBERS, [...(before ?? []), added]);
        return before;
      },
      onError: (_error, _variables, before) => {
        queryClient.setQueryData(NUMBERS, before);
      },
    });
  }

  beforeEach(() => {
    rememberSessionMarker();
    queryClient.setQueryData(NUMBERS, [0]);
  });

  afterEach(() => {
    queryClient.clear();
    localStorage.clear();
  });

  it('leaves the screen when nothing came after it', async () => {
    await expect(write(1).execute(undefined)).rejects.toThrow('refused');
    expect(queryClient.getQueryData(NUMBERS)).toEqual([0]);
  });

  it('takes no later write off the screen with it, and has the list read again', async () => {
    const refused = write(1).execute(undefined);
    const later = queryClient.getMutationCache().build(queryClient, {
      mutationFn: async () => await Promise.resolve(2),
      onMutate: () => queryClient.setQueryData(NUMBERS, [0, 1, 2]),
    });
    await Promise.all([expect(refused).rejects.toThrow('refused'), later.execute(undefined)]);
    expect(queryClient.getQueryData(NUMBERS)).toEqual([0, 1, 2]);
    expect(queryClient.getQueryState(NUMBERS)?.isInvalidated).toBe(true);
  });

  it('brings back no data of the band once the session has ended', async () => {
    const refused = write(1).execute(undefined);
    localStorage.clear();
    queryClient.removeQueries({ queryKey: NUMBERS });
    await expect(refused).rejects.toThrow('refused');
    expect(queryClient.getQueryData(NUMBERS)).toBeUndefined();
  });
});

describe('a session the server stops accepting', () => {
  beforeEach(() => {
    localStorage.clear();
    rememberSessionMarker();
    queryClient.setQueryData<SessionProbeResult>(authKeys.session(), { authenticated: true });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    queryClient.clear();
  });

  it('ends in the tab as soon as any call is refused for it, so the gate sends the member to sign in', async () => {
    answerWith(401, { error: 'session-invalid', reason: 'bad-signature' });

    const response = await api.api.instruments.$get();

    expect(response.status).toBe(401);
    expect(hasSessionMarker()).toBe(false);
    expect(sessionProbe()).toStrictEqual({ authenticated: false });
  });

  it('drops the band data it held and the copy saved on the phone, so the next member to sign in reads none of it', async () => {
    queryClient.setQueryData(SONGS_READ, { songs: [{ id: 'song-1' }] });
    rememberSessionMember('member-1');
    noteLastSync('member-1', new Date());
    localStorage.setItem(PERSISTED_CACHE_KEY, '{"clientState":{}}');
    await bandRowsStorage.setItem(PERSISTED_CACHE_KEY, '{"clientState":{}}');
    answerWith(401, { error: 'session-invalid', reason: 'bad-signature' });

    await api.api.instruments.$get();

    expect(queryClient.getQueryData(SONGS_READ)).toBeUndefined();
    expect(localStorage.getItem(PERSISTED_CACHE_KEY)).toBeNull();
    await vi.waitFor(async () => {
      expect(await bandRowsStorage.getItem(PERSISTED_CACHE_KEY)).toBeNull();
    });
    expect(readLastSync('member-1')).toBeNull();
    expect(readBandStatus()).toBe('stopped');
    expect(sessionProbe()).toStrictEqual({ authenticated: false });
  });

  it('stays open when a 401 refuses what was sent, such as a wrong current password', async () => {
    answerWith(401, { error: 'invalid-password' });

    await api.api.instruments.$get();

    expect(hasSessionMarker()).toBe(true);
    expect(sessionProbe()).toStrictEqual({ authenticated: true });
  });

  it('stays open on a 401 whose body is not JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('Unauthorized', { status: 401 }))),
    );

    await api.api.instruments.$get();

    expect(hasSessionMarker()).toBe(true);
  });

  it('stays open on an answer that is not a 401', async () => {
    answerWith(500, { error: 'session-invalid' });

    await api.api.instruments.$get();

    expect(hasSessionMarker()).toBe(true);
  });
});

async function openAgainAfter(milliseconds: number): Promise<void> {
  await persistQueryClientSave({ queryClient, ...queryCachePersistOptions });
  queryClient.clear();
  const savedAt = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(savedAt + milliseconds);
  await persistQueryClientRestore({ queryClient, ...queryCachePersistOptions });
  vi.restoreAllMocks();
}

describe('the query cache saved on the phone', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('keeps the band and the session however long the app stays closed', async () => {
    const songs = { etag: null, rows: [{ id: 'song-1', sourceTracks: [] }] };
    queryClient.setQueryData(bandListKey('songs'), songs);
    queryClient.setQueryData<SessionProbeResult>(authKeys.session(), { authenticated: true });

    await openAgainAfter(400 * DAY_MS);

    expect(queryClient.getQueryData(bandListKey('songs'))).toStrictEqual(songs);
    expect(sessionProbe()).toStrictEqual({ authenticated: true });
  });

  it('takes over the copy of the earlier version however old, and removes it once its own is on the disk', async () => {
    const songs = { songs: [{ id: 'song-1' }] };
    queryClient.setQueryData(SONGS_READ, songs, { updatedAt: 1 });
    await persistQueryClientSave({ queryClient, ...queryCachePersistOptions });
    const earlier = (await bandRowsStorage.getItem(PERSISTED_CACHE_KEY)) ?? '';
    await bandRowsStorage.removeItem(PERSISTED_CACHE_KEY);
    localStorage.setItem(PERSISTED_CACHE_KEY, earlier);
    queryClient.clear();

    await persistQueryClientRestore({ queryClient, ...queryCachePersistOptions });

    expect(queryClient.getQueryData(bandListKey('songs'))).toStrictEqual({
      etag: null,
      rows: [{ id: 'song-1', sourceTracks: [] }],
    });
    expect(queryClient.getQueryState(bandListKey('songs'))?.isInvalidated).toBe(true);
    expect(localStorage.getItem(PERSISTED_CACHE_KEY)).toBeNull();
    expect(await bandRowsStorage.getItem(PERSISTED_CACHE_KEY)).toContain('song-1');
  });

  it('keeps the copy of the earlier version while the disk refuses its own', async () => {
    queryClient.setQueryData(SONGS_READ, { songs: [{ id: 'song-1' }] });
    await persistQueryClientSave({ queryClient, ...queryCachePersistOptions });
    const earlier = (await bandRowsStorage.getItem(PERSISTED_CACHE_KEY)) ?? '';
    await bandRowsStorage.removeItem(PERSISTED_CACHE_KEY);
    localStorage.setItem(PERSISTED_CACHE_KEY, earlier);
    queryClient.clear();
    vi.spyOn(bandRowsStorage, 'getItem').mockResolvedValue(null);

    await persistQueryClientRestore({ queryClient, ...queryCachePersistOptions });
    vi.restoreAllMocks();

    expect(queryClient.getQueryData(bandListKey('songs'))).toBeDefined();
    expect(localStorage.getItem(PERSISTED_CACHE_KEY)).toBe(earlier);
  });

  it('restores no public page read more than seven days ago', async () => {
    queryClient.setQueryData(concertRegistrationKeys.upcoming(), { concerts: [] });

    await openAgainAfter(8 * DAY_MS);

    expect(queryClient.getQueryData(concertRegistrationKeys.upcoming())).toBeUndefined();
  });

  it('saves the queries under its own key and never a write waiting for the network', async () => {
    queryClient.setQueryData(SONGS_READ, { songs: [{ id: 'song-1' }] });
    queryClient.getMutationCache().build(queryClient, { mutationKey: songKeys.all }, PAUSED_WRITE);

    await persistQueryClientSave({ queryClient, ...queryCachePersistOptions });
    queryClient.clear();
    await persistQueryClientRestore({ queryClient, ...queryCachePersistOptions });

    const saved: unknown = JSON.parse(
      (await bandRowsStorage.getItem(PERSISTED_CACHE_KEY)) ?? 'null',
    );
    expect(saved).toMatchObject({ buster: queryCachePersistOptions.buster });
    expect(queryClient.getQueryData(SONGS_READ)).toStrictEqual({ songs: [{ id: 'song-1' }] });
    expect(queryClient.getMutationCache().getAll()).toEqual([]);
  });
});

function shapesWhere(label: string) {
  return {
    composed: [
      { fields: { passkeys: 1 } },
      { list: 2 },
      { fields: { id: 'string', [label]: 'string', createdAt: 'string' } },
    ],
    routes: { 'GET /api/me/passkeys': 0 },
  };
}

describe('a read whose site keeps a part of the answer', () => {
  const PASSKEYS = [{ id: 'passkey-1', label: 'iPhone de Hugo', createdAt: '2026-12-31' }];

  async function reopenInNextBuild(shapes: object): Promise<void> {
    vi.stubGlobal('__ANSWER_SHAPES__', shapesWhere('label'));
    queryClient.setQueryData(meKeys.passkeys(), PASSKEYS);
    await persistQueryClientSave({ queryClient, ...queryCachePersistOptions });
    queryClient.clear();
    const kept = (await bandRowsStorage.getItem(PERSISTED_CACHE_KEY)) ?? '';
    const { buster } = queryCachePersistOptions;
    await bandRowsStorage.setItem(
      PERSISTED_CACHE_KEY,
      kept.replace(`"buster":"${buster}"`, '"buster":"the build before"'),
    );
    vi.stubGlobal('__ANSWER_SHAPES__', shapes);
    await persistQueryClientRestore({ queryClient, ...queryCachePersistOptions });
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    queryClient.clear();
  });

  it('never leaves a kept part of an answer lost though its answer did not change', async () => {
    await reopenInNextBuild(shapesWhere('label'));
    expect(queryClient.getQueryData(meKeys.passkeys())).toStrictEqual(PASSKEYS);
    expect(queryClient.getQueryState(meKeys.passkeys())?.isInvalidated).toBe(true);
  });

  it('is read again when its answer changed', async () => {
    await reopenInNextBuild(shapesWhere('name'));
    expect(queryClient.getQueryData(meKeys.passkeys())).toBeUndefined();
  });
});

describe('a song preview address', () => {
  afterEach(() => {
    queryClient.clear();
    localStorage.clear();
  });

  it('is never saved on the phone, since Deezer lets it expire', async () => {
    queryClient.setQueryData(songKeys.preview('song-1'), {
      previewUrl: 'https://cdn.example/a.mp3',
    });
    queryClient.setQueryData(songRead('song-1'), { song: { id: 'song-1' } });

    await persistQueryClientSave({ queryClient, ...queryCachePersistOptions });
    queryClient.clear();
    await persistQueryClientRestore({ queryClient, ...queryCachePersistOptions });

    expect(queryClient.getQueryData(songKeys.preview('song-1'))).toBeUndefined();
    expect(queryClient.getQueryData(songRead('song-1'))).toStrictEqual({
      song: { id: 'song-1' },
    });
  });
});

function describeRequests(): string {
  return vi
    .mocked(fetch)
    .mock.calls.map(([request, init]) =>
      [
        request instanceof Request ? request.url : JSON.stringify(request),
        typeof init?.body === 'string' ? init.body : '',
      ].join(' '),
    )
    .join('\n');
}

describe('what the phone keeps for the evening', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    window.dispatchEvent(new Event('pointerdown'));
    rememberSessionMarker();
    answerWith(200, {});
    queryClient.setQueryData<SessionProbeResult>(authKeys.session(), { authenticated: true });
    seedBandList(queryClient, 'setlists', []);
    void startBand(queryClient, 'member-1');
    await vi.advanceTimersByTimeAsync(1_000);
  });

  afterEach(() => {
    stopBand();
    vi.unstubAllGlobals();
    queryClient.clear();
    localStorage.clear();
    vi.useRealTimers();
  });

  it('is read when the app opens, even right after the last read', () => {
    expect(describeRequests()).toContain('/api/setlists');
  });

  it('is read again once a change made it outdated, though no screen shows it', async () => {
    vi.mocked(fetch).mockClear();
    void queryClient.invalidateQueries({ queryKey: SETLISTS });
    await vi.advanceTimersByTimeAsync(1_000);
    expect(describeRequests()).toContain('/api/setlists');
  });

  it('is read again by itself once the network answers, though no screen shows it and other reads went through', async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError('Failed to fetch'));
    void queryClient.invalidateQueries({ queryKey: SETLISTS });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(queryClient.getQueryState(SETLISTS)?.status).toBe('error');
    answerWith(200, {});
    await vi.advanceTimersByTimeAsync(60_000);
    expect(describeRequests()).toContain('/api/setlists');
  });
});

describe('a read whose answer the network cuts', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.dispatchEvent(new Event('pointerdown'));
  });

  afterEach(() => {
    vi.useRealTimers();
    queryClient.clear();
  });

  it('is asked again while a member is there, never after nine minutes without a gesture, and again at their first gesture', async () => {
    const read = vi.fn(async () => {
      await Promise.resolve();
      throw new NetworkDropError(new TypeError('Failed to fetch'));
    });
    const observer = new QueryObserver(queryClient, { queryKey: SONGS_READ, queryFn: read });
    const stopWatching = observer.subscribe(() => undefined);
    await vi.advanceTimersByTimeAsync(ABSENCE_DELAY_MS);
    expect(read.mock.calls.length).toBeGreaterThan(1);

    await vi.advanceTimersByTimeAsync(60_000);
    read.mockClear();
    await vi.advanceTimersByTimeAsync(ABSENCE_DELAY_MS);
    expect(read).not.toHaveBeenCalled();

    window.dispatchEvent(new Event('pointerdown'));
    await vi.advanceTimersByTimeAsync(0);
    expect(read).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(read.mock.calls.length).toBeGreaterThan(1);
    stopWatching();
  });
});

describe('a poor signal that cuts the same read again and again', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    queryClient.clear();
    vi.useRealTimers();
  });

  it('waits one second again at each new cut, however many cuts came before', async () => {
    const signal = { isCut: false };
    const startedAt: number[] = [];
    const observer = new QueryObserver(queryClient, {
      queryKey: SETLISTS,
      queryFn: () => {
        startedAt.push(Date.now());
        return signal.isCut
          ? Promise.reject(new NetworkDropError(new TypeError('Failed to fetch')))
          : Promise.resolve({ setlists: [] });
      },
    });
    const stop = observer.subscribe(() => undefined);
    await vi.advanceTimersByTimeAsync(0);
    const waitsOfEachCut: number[][] = [];
    for (let cut = 0; cut < 4; cut += 1) {
      signal.isCut = true;
      startedAt.length = 0;
      await observer.refetch();
      await vi.advanceTimersByTimeAsync(2_500);
      signal.isCut = false;
      await vi.advanceTimersByTimeAsync(10_000);
      waitsOfEachCut.push(startedAt.slice(1).map((time, index) => time - (startedAt[index] ?? 0)));
    }
    stop();
    expect(waitsOfEachCut).toEqual([
      [1_000, 2_000],
      [1_000, 2_000],
      [1_000, 2_000],
      [1_000, 2_000],
    ]);
  });
});

describe('a read the server refused', () => {
  it('is not asked again when the member comes back', async () => {
    vi.useFakeTimers();
    window.dispatchEvent(new Event('pointerdown'));
    const read = vi.fn(async () => {
      await Promise.resolve();
      throw new Error('songs 404');
    });
    const observer = new QueryObserver(queryClient, { queryKey: SONGS_READ, queryFn: read });
    const stopWatching = observer.subscribe(() => undefined);
    await vi.advanceTimersByTimeAsync(ABSENCE_DELAY_MS + 1);
    window.dispatchEvent(new Event('pointerdown'));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(read).toHaveBeenCalledTimes(1);
    stopWatching();
    queryClient.clear();
    vi.useRealTimers();
  });
});

async function countReadsOnReturn(staleTime: number): Promise<number> {
  const read = vi.fn(() => Promise.resolve({ sessions: [] }));
  const observer = new QueryObserver(queryClient, {
    queryKey: ['concert-registrations', 'upcoming'],
    queryFn: read,
    staleTime,
  });
  const stopWatching = observer.subscribe(() => undefined);
  await vi.advanceTimersByTimeAsync(ABSENCE_DELAY_MS + 1);
  expect(read).toHaveBeenCalledTimes(1);
  window.dispatchEvent(new Event('pointerdown'));
  window.dispatchEvent(new Event('keydown'));
  await vi.advanceTimersByTimeAsync(1_000);
  stopWatching();
  return read.mock.calls.length - 1;
}

describe('a read that went stale while nobody was there', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.dispatchEvent(new Event('pointerdown'));
  });

  afterEach(() => {
    queryClient.clear();
    localStorage.clear();
    vi.useRealTimers();
  });

  it('is read again once at the first gesture of a visitor, who has no live connection', async () => {
    expect(await countReadsOnReturn(300_000)).toBe(1);
  });

  it('is left alone while it is still fresh', async () => {
    expect(await countReadsOnReturn(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('is left to the live connection of a signed-in member, so no read leaves twice', async () => {
    queryClient.setQueryData<SessionProbeResult>(authKeys.session(), { authenticated: true });
    expect(await countReadsOnReturn(300_000)).toBe(0);
  });
});

describe('how long a read stays fresh', () => {
  it('keeps band data five minutes, so returning to the app refetches nothing', () => {
    expect(queryClient.defaultQueryOptions({ queryKey: SONGS_READ }).staleTime).toBe(300_000);
  });

  it('keeps a setlist five minutes too, because a change another member makes now arrives as an invalidation', () => {
    expect(
      queryClient.defaultQueryOptions({ queryKey: bandListKey('setlistEntries') }).staleTime,
    ).toBe(300_000);
  });
});
