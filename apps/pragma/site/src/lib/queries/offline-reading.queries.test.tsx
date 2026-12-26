// @vitest-environment jsdom
import type { QueryClient } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetSessionMarker, rememberSessionMarker } from '../session-marker.adapter';
import { isShownOnScreen } from '../failure-notice.core';
import { authKeys } from './auth.queries';
import { useOfflineReading } from './offline-reading.queries';
import {
  createIsolatedQueryClient,
  jsonResponse,
  type MountedTree,
  mountWithClient,
  stubFetch,
} from './queries.test-utils';
import { sessionKeys } from './sessions.queries';
import { setlistKeys } from './setlists.queries';
import { songKeys } from './songs.queries';

const NEXT_SESSION = { id: 'session-next', date: '2099-06-01T18:00:00.000Z' };
const LATER_SESSION = { id: 'session-later', date: '2099-07-01T18:00:00.000Z' };

const ANSWERS: Readonly<Record<string, unknown>> = {
  '/api/songs': { songs: [] },
  '/api/setlists': { setlists: [] },
  '/api/sessions': { sessions: [LATER_SESSION, NEXT_SESSION] },
  '/api/sessions/session-next': { session: NEXT_SESSION },
  '/api/setlists/by-session/session-next': { setlists: [{ id: 'setlist-next' }] },
  '/api/setlists/setlist-next': { setlist: { id: 'setlist-next', name: 'Next' } },
  '/api/setlists/setlist-next/entries': { entries: [] },
  '/api/setlists/setlist-next/breaks': { breaks: [] },
  '/api/gear-items/session-next': { items: [] },
  '/api/instruments': { instruments: [] },
  '/api/me': { memberId: 'member-1' },
  '/api/members': { members: [] },
  '/api/spotify/connection': { status: 'none', accountId: null, accountName: null },
  '/api/tasks': { tasks: [] },
  '/api/transition-comments': { comments: [] },
};

const SHARED_PATHS = ['/api/instruments', '/api/me', '/api/members'];

function readTwice(paths: readonly string[]): string[] {
  return paths.flatMap((path) => [path, path]);
}

const NOT_FOUND_STATUS = 404;

function answerFrom(answers: Readonly<Record<string, unknown>>): ReturnType<typeof stubFetch> {
  return stubFetch((request) => {
    const body = answers[new URL(request.url).pathname];
    return Promise.resolve(
      body === undefined ? jsonResponse({}, NOT_FOUND_STATUS) : jsonResponse(body),
    );
  });
}

function listRequestedPaths(stub: ReturnType<typeof stubFetch>): string[] {
  return stub.calls.map((request) => new URL(request.url).pathname).toSorted();
}

function createSignedInQueryClient() {
  rememberSessionMarker();
  const queryClient = createIsolatedQueryClient();
  queryClient.setQueryData(authKeys.session(), { authenticated: true });
  return queryClient;
}

function OpenApp(): null {
  useOfflineReading();
  return null;
}

// @FollowsBlueprint test-query-hook
describe('loading what a member reads offline', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;
  let app: MountedTree | null = null;

  async function openApp(queryClient: QueryClient): Promise<void> {
    app = mountWithClient(queryClient, <OpenApp />);
    await act(() => vi.advanceTimersByTimeAsync(5_000));
  }

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    app?.unmount();
    app = null;
    stub?.restore();
    stub = null;
    vi.useRealTimers();
  });

  it('reads the shared lists, then the next session, its gear, its setlists, and all a setlist shows', async () => {
    const queryClient = createSignedInQueryClient();
    stub = answerFrom(ANSWERS);

    await openApp(queryClient);

    expect(listRequestedPaths(stub)).toEqual([
      '/api/gear-items/session-next',
      ...SHARED_PATHS,
      '/api/sessions',
      '/api/sessions/session-next',
      '/api/setlists',
      '/api/setlists/by-session/session-next',
      '/api/setlists/setlist-next',
      '/api/setlists/setlist-next/breaks',
      '/api/setlists/setlist-next/entries',
      '/api/songs',
      '/api/spotify/connection',
      '/api/tasks',
      '/api/transition-comments',
    ]);
    expect(queryClient.getQueryData(setlistKeys.detail('setlist-next'))).toEqual({
      setlist: { id: 'setlist-next', name: 'Next' },
    });
    expect(queryClient.getQueryData(setlistKeys.entriesOf('setlist-next'))).toEqual({
      entries: [],
    });
  });

  it('takes each song from the catalogue list and leaves alone a song written since', async () => {
    const queryClient = createSignedInQueryClient();
    queryClient.setQueryData(
      songKeys.byId('song-held'),
      { song: { id: 'song-held', title: 'A' } },
      { updatedAt: Date.now() + 60_000 },
    );
    queryClient.setQueryData(
      songKeys.byId('song-old'),
      { song: { id: 'song-old', title: 'C' } },
      { updatedAt: 1 },
    );
    stub = answerFrom({
      ...ANSWERS,
      '/api/songs': {
        songs: [
          { id: 'song-held', title: 'B' },
          { id: 'song-old', title: 'D' },
          { id: 'song-listed' },
        ],
      },
    });

    await openApp(queryClient);

    expect(listRequestedPaths(stub)).not.toContainEqual(expect.stringMatching(/^\/api\/songs\//));
    expect(queryClient.getQueryData(songKeys.byId('song-listed'))).toEqual({
      song: { id: 'song-listed' },
    });
    expect(queryClient.getQueryData(songKeys.byId('song-held'))).toEqual({
      song: { id: 'song-held', title: 'A' },
    });
    expect(queryClient.getQueryData(songKeys.byId('song-old'))).toEqual({
      song: { id: 'song-old', title: 'D' },
    });
  });

  it('reads again a setlist another member changed since', async () => {
    const queryClient = createSignedInQueryClient();
    const key = setlistKeys.entriesOf('setlist-next');
    queryClient.setQueryData(key, { entries: [{ id: 'removed-since' }] });
    await queryClient.invalidateQueries({ queryKey: key });
    stub = answerFrom(ANSWERS);

    await openApp(queryClient);

    expect(queryClient.getQueryData(key)).toEqual({ entries: [] });
  });

  it('reads again at each opening what was read a moment before', async () => {
    const queryClient = createSignedInQueryClient();
    queryClient.setDefaultOptions({ queries: { retry: false, staleTime: 300_000 } });
    queryClient.setQueryData(setlistKeys.entriesOf('setlist-next'), { entries: [{ id: 'old' }] });
    stub = answerFrom(ANSWERS);

    await openApp(queryClient);

    expect(queryClient.getQueryData(setlistKeys.entriesOf('setlist-next'))).toEqual({
      entries: [],
    });
  });

  it('starts as soon as the member signs in, and stops when the session ends', async () => {
    rememberSessionMarker();
    const queryClient = createIsolatedQueryClient();
    stub = answerFrom(ANSWERS);
    await openApp(queryClient);
    expect(stub.calls).toEqual([]);

    queryClient.setQueryData(authKeys.session(), { authenticated: true });
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(listRequestedPaths(stub)).toContain('/api/setlists/setlist-next/entries');

    queryClient.setQueryData(authKeys.session(), { authenticated: false });
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    const readsBefore = stub.calls.length;
    await queryClient.invalidateQueries();
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(stub.calls).toHaveLength(readsBefore);
  });

  it('keeps the setlist when the gear cannot be read', async () => {
    const queryClient = createSignedInQueryClient();
    stub = answerFrom({ ...ANSWERS, '/api/gear-items/session-next': undefined });

    await openApp(queryClient);

    expect(queryClient.getQueryData(setlistKeys.entriesOf('setlist-next'))).toEqual({
      entries: [],
    });
  });

  it('preloads a session that started earlier today, as home shows it', async () => {
    vi.setSystemTime(new Date('2026-11-05T20:00:00.000Z'));
    const startedToday = { id: 'session-next', date: '2026-11-05T17:00:00.000Z' };
    const queryClient = createSignedInQueryClient();
    stub = answerFrom({ ...ANSWERS, '/api/sessions': { sessions: [LATER_SESSION, startedToday] } });

    await openApp(queryClient);

    expect(listRequestedPaths(stub)).toContain('/api/sessions/session-next');
    expect(listRequestedPaths(stub)).not.toContain('/api/sessions/session-later');
  });

  it('stops after the shared lists when no session lies ahead', async () => {
    const queryClient = createSignedInQueryClient();
    stub = answerFrom({ ...ANSWERS, '/api/sessions': { sessions: [] } });

    await openApp(queryClient);

    expect(listRequestedPaths(stub)).toEqual([
      ...SHARED_PATHS,
      '/api/sessions',
      '/api/setlists',
      '/api/songs',
      '/api/spotify/connection',
      '/api/tasks',
      '/api/transition-comments',
    ]);
  });

  it('never probes the session itself, so a start with no probe answer sends nothing', async () => {
    rememberSessionMarker();
    const queryClient = createIsolatedQueryClient();
    stub = answerFrom(ANSWERS);

    await openApp(queryClient);

    expect(stub.calls).toEqual([]);
  });

  it('sends nothing on a browser that never signed in', async () => {
    forgetSessionMarker();
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(authKeys.session(), { authenticated: true });
    stub = answerFrom(ANSWERS);

    await openApp(queryClient);

    expect(stub.calls).toEqual([]);
  });

  it('sends nothing once the session has ended', async () => {
    rememberSessionMarker();
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(authKeys.session(), { authenticated: false });
    stub = answerFrom(ANSWERS);

    await openApp(queryClient);

    expect(stub.calls).toEqual([]);
  });

  it('picks the next session from the list it last held when the network is gone', async () => {
    const queryClient = createSignedInQueryClient();
    queryClient.setQueryData(sessionKeys.list(), { sessions: [NEXT_SESSION] });
    stub = stubFetch(() => Promise.reject(new TypeError('offline')));

    await openApp(queryClient);

    expect(listRequestedPaths(stub)).toEqual(
      readTwice([
        '/api/gear-items/session-next',
        ...SHARED_PATHS,
        '/api/sessions',
        '/api/sessions/session-next',
        '/api/setlists',
        '/api/setlists/by-session/session-next',
        '/api/songs',
        '/api/spotify/connection',
        '/api/tasks',
        '/api/transition-comments',
      ]),
    );
  });

  it('counts none of its reads as shown on the screen, so a cut raises no notice', async () => {
    const queryClient = createSignedInQueryClient();
    stub = answerFrom(ANSWERS);

    await openApp(queryClient);

    const reads = queryClient.getQueryCache().findAll({ type: 'active' });
    const shown = reads.filter((read) => isShownOnScreen(read)).map((read) => read.queryKey);
    expect(reads.length).toBeGreaterThan(SHARED_PATHS.length);
    expect(shown).toEqual([]);
  });

  it('stops quietly when the network is gone and no list was ever held', async () => {
    const queryClient = createSignedInQueryClient();
    stub = stubFetch(() => Promise.reject(new TypeError('offline')));

    await openApp(queryClient);

    expect(listRequestedPaths(stub)).toEqual(
      readTwice([
        ...SHARED_PATHS,
        '/api/sessions',
        '/api/setlists',
        '/api/songs',
        '/api/spotify/connection',
        '/api/tasks',
        '/api/transition-comments',
      ]),
    );
  });
});
