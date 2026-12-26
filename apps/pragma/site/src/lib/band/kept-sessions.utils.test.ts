import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { bandListKey } from './band-lists.core';
import { readKeptSessions, whenSessionsAreRead } from './kept-sessions.utils';

const SESSIONS_KEY = bandListKey('sessions');
const ROWS: readonly never[] = [];
const KEPT = { etag: null, rows: ROWS };

function openClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function neverStopped(): AbortSignal {
  return new AbortController().signal;
}

function isListenedTo(client: QueryClient): boolean {
  return client.getQueryCache().hasListeners();
}

describe('the sessions the friends wait for', () => {
  it('are unknown until a list is kept', () => {
    const client = openClient();
    expect(readKeptSessions(client)).toBeUndefined();
    client.setQueryData(SESSIONS_KEY, KEPT);
    expect(readKeptSessions(client)).toBe(ROWS);
  });

  it('come at once when they are already kept', async () => {
    const client = openClient();
    client.setQueryData(SESSIONS_KEY, KEPT);
    await expect(whenSessionsAreRead(client, neverStopped())).resolves.toBe(ROWS);
    expect(isListenedTo(client)).toBe(false);
  });

  it('come once they are read, whatever else is read before', async () => {
    const client = openClient();
    const waited = whenSessionsAreRead(client, neverStopped());
    client.setQueryData(bandListKey('songs'), KEPT);
    client.setQueryData(SESSIONS_KEY, KEPT);
    await expect(waited).resolves.toBe(ROWS);
    expect(isListenedTo(client)).toBe(false);
  });

  it('fail with the error of their own read', async () => {
    const client = openClient();
    const failure = new Error('the server answered 503');
    const waited = whenSessionsAreRead(client, neverStopped());
    const read = client.query({
      queryKey: SESSIONS_KEY,
      queryFn: async () => await Promise.reject(failure),
    });
    await expect(read).rejects.toBe(failure);
    await expect(waited).rejects.toBe(failure);
    expect(isListenedTo(client)).toBe(false);
  });

  it('are no longer waited for once the band stops', async () => {
    const client = openClient();
    const stopping = new AbortController();
    const waited = whenSessionsAreRead(client, stopping.signal);
    stopping.abort();
    await expect(waited).rejects.toMatchObject({
      name: 'AbortError',
      message: 'the band stopped',
    });
    expect(isListenedTo(client)).toBe(false);
  });
});
