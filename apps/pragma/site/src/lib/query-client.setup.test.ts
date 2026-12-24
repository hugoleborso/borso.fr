// @vitest-environment jsdom
import { type MutationState, QueryObserver } from '@tanstack/react-query';
import {
  persistQueryClientRestore,
  persistQueryClientSave,
} from '@tanstack/react-query-persist-client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api.client';
import { ABSENCE_DELAY_MS } from './member-presence.adapter';
import { NetworkDropError } from './read-batch.core';
import { authKeys, type SessionProbeResult } from './queries/auth.queries';
import { setlistKeys } from './queries/setlists.queries';
import { songKeys } from './queries/songs.queries';
import {
  queryCachePersistOptions,
  queryClient,
  readAgainWhenMemberReturns,
  refreshOfflineReading,
  startOfflineReading,
} from './query-client.setup';
import { hasSessionMarker, rememberSessionMarker } from './session-marker.adapter';

function answerWith(status: number, body: unknown): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status }))),
  );
}

const PERSISTED_CACHE_KEY = 'pragma.query-cache';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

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

beforeAll(readAgainWhenMemberReturns);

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
    queryClient.setQueryData(songKeys.list(), { songs: [{ id: 'song-1' }] });
    localStorage.setItem(PERSISTED_CACHE_KEY, '{"clientState":{}}');
    answerWith(401, { error: 'session-invalid', reason: 'bad-signature' });

    await api.api.instruments.$get();

    expect(queryClient.getQueryData(songKeys.list())).toBeUndefined();
    expect(localStorage.getItem(PERSISTED_CACHE_KEY)).toBeNull();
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

describe('the query cache saved on the phone', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('keeps a query for as long as the saved copy lives, so a restored query is not collected at once', () => {
    expect(queryCachePersistOptions.maxAge).toBe(SEVEN_DAYS_MS);
    expect(queryClient.getDefaultOptions().queries?.gcTime).toBe(queryCachePersistOptions.maxAge);
  });

  it('restores no band data from a copy saved more than seven days ago', async () => {
    queryClient.setQueryData(songKeys.list(), { songs: [{ id: 'song-1' }] });
    await persistQueryClientSave({ queryClient, ...queryCachePersistOptions });
    queryClient.clear();
    const savedAt = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(savedAt + SEVEN_DAYS_MS + 1);

    await persistQueryClientRestore({ queryClient, ...queryCachePersistOptions });

    vi.restoreAllMocks();
    expect(queryClient.getQueryData(songKeys.list())).toBeUndefined();
  });

  it('saves the queries under its own key and never a write waiting for the network', async () => {
    queryClient.setQueryData(songKeys.list(), { songs: [{ id: 'song-1' }] });
    queryClient.getMutationCache().build(queryClient, { mutationKey: songKeys.all }, PAUSED_WRITE);

    await persistQueryClientSave({ queryClient, ...queryCachePersistOptions });
    queryClient.clear();
    await persistQueryClientRestore({ queryClient, ...queryCachePersistOptions });

    const saved: unknown = JSON.parse(localStorage.getItem(PERSISTED_CACHE_KEY) ?? 'null');
    expect(saved).toMatchObject({ buster: queryCachePersistOptions.buster });
    expect(queryClient.getQueryData(songKeys.list())).toStrictEqual({ songs: [{ id: 'song-1' }] });
    expect(queryClient.getMutationCache().getAll()).toEqual([]);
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
    queryClient.setQueryData(songKeys.byId('song-1'), { song: { id: 'song-1' } });

    await persistQueryClientSave({ queryClient, ...queryCachePersistOptions });
    queryClient.clear();
    await persistQueryClientRestore({ queryClient, ...queryCachePersistOptions });

    expect(queryClient.getQueryData(songKeys.preview('song-1'))).toBeUndefined();
    expect(queryClient.getQueryData(songKeys.byId('song-1'))).toStrictEqual({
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
  const TWO_MINUTES_MS = 120_000;

  beforeEach(async () => {
    vi.useFakeTimers();
    window.dispatchEvent(new Event('pointerdown'));
    rememberSessionMarker();
    answerWith(200, {});
    queryClient.setQueryData<SessionProbeResult>(authKeys.session(), { authenticated: true });
    await vi.advanceTimersByTimeAsync(60_000);
    queryClient.setQueryData(setlistKeys.list(), { setlists: [] });
    await vi.advanceTimersByTimeAsync(TWO_MINUTES_MS);
    vi.mocked(fetch).mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    queryClient.clear();
    localStorage.clear();
    vi.useRealTimers();
  });

  it('is read again when the app opens, even two minutes after the last read', async () => {
    startOfflineReading();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(describeRequests()).toContain('/api/setlists');
  });

  it('is left alone on a refresh while nothing says it changed', async () => {
    refreshOfflineReading();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(describeRequests()).not.toContain('/api/setlists');
  });

  it('is read again on a refresh once a change made it outdated, though no screen shows it', async () => {
    await queryClient.invalidateQueries({ queryKey: setlistKeys.list() });
    expect(describeRequests()).toBe('');
    refreshOfflineReading();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(describeRequests()).toContain('/api/setlists');
  });

  it('is read again when the member comes back after nine minutes', async () => {
    await vi.advanceTimersByTimeAsync(ABSENCE_DELAY_MS + 1);
    vi.mocked(fetch).mockClear();
    window.dispatchEvent(new Event('pointerdown'));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(describeRequests()).toContain('/api/setlists');
  });

  it('is read again by itself once the network answers, though no screen shows it', async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError('Failed to fetch'));
    startOfflineReading();
    await vi.advanceTimersByTimeAsync(10_000);
    answerWith(200, {});
    await vi.advanceTimersByTimeAsync(60_000);
    expect(describeRequests()).toContain('/api/setlists');
  });
});

describe('a member who signs in', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    queryClient.clear();
    localStorage.clear();
  });

  it('starts loading the offline reading at once, without waiting for the next start of the app', async () => {
    rememberSessionMarker();
    answerWith(200, { songs: [], sessions: [] });

    queryClient.setQueryData<SessionProbeResult>(authKeys.session(), { authenticated: true });

    await vi.waitFor(() => {
      expect(describeRequests()).toContain('/api/sessions');
    });
  });

  it('loads nothing on a restore that holds no probe answer, and never probes for one', async () => {
    rememberSessionMarker();
    answerWith(200, { songs: [], sessions: [] });

    startOfflineReading();
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });

    expect(fetch).not.toHaveBeenCalled();
  });

  it('loads nothing when the probe says the session is gone', async () => {
    rememberSessionMarker();
    answerWith(200, {});

    queryClient.setQueryData<SessionProbeResult>(authKeys.session(), { authenticated: false });
    await Promise.resolve();

    expect(fetch).not.toHaveBeenCalled();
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
    const observer = new QueryObserver(queryClient, { queryKey: songKeys.list(), queryFn: read });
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

describe('a read the server refused', () => {
  it('is not asked again when the member comes back', async () => {
    vi.useFakeTimers();
    window.dispatchEvent(new Event('pointerdown'));
    const read = vi.fn(async () => {
      await Promise.resolve();
      throw new Error('songs 404');
    });
    const observer = new QueryObserver(queryClient, { queryKey: songKeys.list(), queryFn: read });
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
    expect(queryClient.defaultQueryOptions({ queryKey: songKeys.list() }).staleTime).toBe(300_000);
  });

  it('keeps a setlist five minutes too, because a change another member makes now arrives as an invalidation', () => {
    expect(
      queryClient.defaultQueryOptions({ queryKey: setlistKeys.entriesOf('setlist-1') }).staleTime,
    ).toBe(300_000);
  });
});
