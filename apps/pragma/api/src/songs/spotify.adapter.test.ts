/**
 * @vitest-environment node
 */

// @FollowsBlueprint test-node-adapter

import { afterEach, describe, expect, it, vi } from 'vitest';
import { runInWideEvent } from '../helpers/observability/wide-event.adapter';
import {
  type ExternalFetcher,
  lookUpSpotifyTrack,
  readSpotifyCredentials,
  type SpotifyState,
} from './spotify.adapter';

const ISRC = 'USQX91300108';
const TRACK_ID = '2Foc5Q5nqNiosCNqttzHof';
const PARAMETER_NAME = '/pragma/prod/spotify';
const HOUR_IN_SECONDS = 3_600;

function freshState(): SpotifyState {
  return { token: null, credentials: null };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

function tokenThenSearch(trackItems: { id: string }[]): ExternalFetcher {
  return (url) =>
    Promise.resolve(
      url.startsWith('https://accounts.spotify.com')
        ? jsonResponse({ access_token: 'token-1', expires_in: HOUR_IN_SECONDS })
        : jsonResponse({ tracks: { items: trackItems } }),
    );
}

function readsParameter(value: string | undefined) {
  return () => Promise.resolve(value);
}

const refusedTokenThenSearch: ExternalFetcher = (url) =>
  Promise.resolve(
    url.startsWith('https://accounts.spotify.com')
      ? jsonResponse({ access_token: 'refused', expires_in: HOUR_IN_SECONDS }, 400)
      : jsonResponse({ tracks: { items: [{ id: TRACK_ID }] } }),
  );

const tokenThenRefusedSearch: ExternalFetcher = (url) =>
  Promise.resolve(
    url.startsWith('https://accounts.spotify.com')
      ? jsonResponse({ access_token: 'token-1', expires_in: HOUR_IN_SECONDS })
      : jsonResponse({ tracks: { items: [{ id: TRACK_ID }] } }, 429),
  );

async function lookUpInWideEvent(...input: Parameters<typeof lookUpSpotifyTrack>) {
  const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  const found = await runInWideEvent({}, async () => await lookUpSpotifyTrack(...input));
  const writtenEvent: unknown = JSON.parse(String(write.mock.calls[0]?.[0]));
  return { found, writtenEvent };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('lookUpSpotifyTrack', () => {
  it('asks the origins the environment names, which is how the dev server reaches its fake', async () => {
    vi.stubEnv('SPOTIFY_ACCOUNTS_ORIGIN', 'http://localhost:3008/fake');
    vi.stubEnv('SPOTIFY_API_ORIGIN', 'http://localhost:3008/fake');
    const fetcher = vi.fn<ExternalFetcher>((url) =>
      Promise.resolve(
        url.endsWith('/api/token')
          ? jsonResponse({ access_token: 'token-1', expires_in: HOUR_IN_SECONDS })
          : jsonResponse({ tracks: { items: [{ id: TRACK_ID }] } }),
      ),
    );
    const state = { token: null, credentials: { clientId: 'client-1', clientSecret: 'secret-1' } };
    await lookUpSpotifyTrack([ISRC], { fetcher, state });
    expect(fetcher.mock.calls.map(([url]) => url)).toStrictEqual([
      'http://localhost:3008/fake/api/token',
      `http://localhost:3008/fake/v1/search?q=isrc%3A${ISRC}&type=track&limit=1`,
    ]);
  });

  it('asks nothing when the song carries no usable ISRC, though it could have', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const fetcher = vi.fn(tokenThenSearch([{ id: TRACK_ID }]));
    expect(await lookUpSpotifyTrack([], { fetcher, state: freshState() })).toStrictEqual({
      kind: 'unanswered',
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('never reads a parameter the environment does not name', async () => {
    const fetcher = vi.fn(tokenThenSearch([{ id: TRACK_ID }]));
    const readParameter = vi.fn(readsParameter('id-1:secret-1'));
    const { found, writtenEvent } = await lookUpInWideEvent([ISRC], {
      fetcher,
      state: freshState(),
      readParameter,
    });
    expect(found).toStrictEqual({ kind: 'unanswered' });
    expect(readParameter).not.toHaveBeenCalled();
    expect(fetcher).not.toHaveBeenCalled();
    expect(writtenEvent).not.toHaveProperty(['spotify.failure']);
  });

  it('asks nothing when the named parameter holds no usable pair', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS_PARAMETER', PARAMETER_NAME);
    const fetcher = vi.fn(tokenThenSearch([{ id: TRACK_ID }]));
    const { found, writtenEvent } = await lookUpInWideEvent([ISRC], {
      fetcher,
      state: freshState(),
      readParameter: readsParameter(undefined),
    });
    expect(found).toStrictEqual({ kind: 'unanswered' });
    expect(fetcher).not.toHaveBeenCalled();
    expect(writtenEvent).not.toHaveProperty(['spotify.failure']);
  });

  it('reads the credential from the parameter the environment names', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS_PARAMETER', PARAMETER_NAME);
    const readParameter = vi.fn(readsParameter('id-1:secret-1'));
    const found = await lookUpSpotifyTrack([ISRC], {
      fetcher: tokenThenSearch([{ id: TRACK_ID }]),
      state: freshState(),
      readParameter,
    });
    expect(found).toStrictEqual({ kind: 'found', trackId: TRACK_ID });
    expect(readParameter).toHaveBeenCalledWith(PARAMETER_NAME);
  });

  it('prefers an inline credential, which is how a developer runs it locally', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    vi.stubEnv('SPOTIFY_CREDENTIALS_PARAMETER', PARAMETER_NAME);
    const readParameter = vi.fn(readsParameter('other:other'));
    const found = await lookUpSpotifyTrack([ISRC], {
      fetcher: tokenThenSearch([{ id: TRACK_ID }]),
      state: freshState(),
      readParameter,
    });
    expect(found).toStrictEqual({ kind: 'found', trackId: TRACK_ID });
    expect(readParameter).not.toHaveBeenCalled();
  });

  it('asks for the ISRC as a filter rather than as free text', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const fetcher = vi.fn(tokenThenSearch([{ id: TRACK_ID }]));
    await lookUpSpotifyTrack([ISRC], { fetcher, state: freshState() });
    const searchCall = fetcher.mock.calls.find(([url]) => url.includes('/v1/search'));
    expect(searchCall?.[0]).toContain(`q=${encodeURIComponent(`isrc:${ISRC}`)}`);
    expect(searchCall?.[0]).toContain('type=track');
    expect(searchCall?.[1]?.headers).toMatchObject({
      Authorization: 'Bearer token-1',
      Accept: 'application/json',
    });
  });

  it('sends the client credentials as basic authorisation, never in the body', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const fetcher = vi.fn(tokenThenSearch([{ id: TRACK_ID }]));
    await lookUpSpotifyTrack([ISRC], { fetcher, state: freshState() });
    const [, init] = fetcher.mock.calls[0] ?? [];
    const expected = Buffer.from('id-1:secret-1').toString('base64');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toMatchObject({
      Authorization: `Basic ${expected}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    });
    expect(init?.body).toBe('grant_type=client_credentials');
  });

  it('reuses a token it already holds rather than minting one per song', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const fetcher = vi.fn(tokenThenSearch([{ id: TRACK_ID }]));
    const state = freshState();
    await lookUpSpotifyTrack([ISRC], { fetcher, state, now: () => 0 });
    await lookUpSpotifyTrack([ISRC], { fetcher, state, now: () => 0 });
    const tokenCalls = fetcher.mock.calls.filter(([url]) =>
      url.startsWith('https://accounts.spotify.com'),
    );
    expect(tokenCalls).toHaveLength(1);
  });

  it('mints one token for lookups that start together', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const fetcher = vi.fn(tokenThenSearch([{ id: TRACK_ID }]));
    const state = freshState();
    const lookups = await Promise.all([
      lookUpSpotifyTrack([ISRC], { fetcher, state }),
      lookUpSpotifyTrack([ISRC], { fetcher, state }),
    ]);
    expect(lookups).toStrictEqual([
      { kind: 'found', trackId: TRACK_ID },
      { kind: 'found', trackId: TRACK_ID },
    ]);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('mints again after a refused mint, rather than keeping the refusal', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const state = freshState();
    await lookUpSpotifyTrack([ISRC], { fetcher: refusedTokenThenSearch, state });
    const retried = await lookUpSpotifyTrack([ISRC], {
      fetcher: tokenThenSearch([{ id: TRACK_ID }]),
      state,
    });
    expect(retried).toStrictEqual({ kind: 'found', trackId: TRACK_ID });
  });

  it('hands its deadline to both calls, and none when the caller names none', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const fetcher = vi.fn(tokenThenSearch([{ id: TRACK_ID }]));
    const { signal } = new AbortController();
    await lookUpSpotifyTrack([ISRC], { fetcher, state: freshState(), signal });
    await lookUpSpotifyTrack([ISRC], { fetcher, state: freshState() });
    expect(fetcher.mock.calls.map(([, init]) => init.signal)).toStrictEqual([
      signal,
      signal,
      null,
      null,
    ]);
  });

  it('reads no body of a refused search, which may not be json', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const { found, writtenEvent } = await lookUpInWideEvent([ISRC], {
      fetcher: (url) =>
        url.startsWith('https://accounts.spotify.com')
          ? tokenThenSearch([])(url, {})
          : Promise.resolve(new Response('Too many requests', { status: 429 })),
      state: freshState(),
    });
    expect(found).toStrictEqual({ kind: 'unanswered' });
    expect(writtenEvent).not.toHaveProperty(['spotify.failure']);
  });

  it('mints a new token once the one it held has expired', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const fetcher = vi.fn(tokenThenSearch([{ id: TRACK_ID }]));
    const state = freshState();
    await lookUpSpotifyTrack([ISRC], { fetcher, state, now: () => 0 });
    await lookUpSpotifyTrack([ISRC], { fetcher, state, now: () => HOUR_IN_SECONDS * 1_000 });
    const tokenCalls = fetcher.mock.calls.filter(([url]) =>
      url.startsWith('https://accounts.spotify.com'),
    );
    expect(tokenCalls).toHaveLength(2);
  });

  it('reads the credential once, so a warm instance never asks the store twice', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS_PARAMETER', PARAMETER_NAME);
    const readParameter = vi.fn(readsParameter('id-1:secret-1'));
    const state = freshState();
    await lookUpSpotifyTrack([ISRC], {
      fetcher: tokenThenSearch([{ id: TRACK_ID }]),
      state,
      readParameter,
    });
    await lookUpSpotifyTrack([ISRC], {
      fetcher: tokenThenSearch([{ id: TRACK_ID }]),
      state,
      readParameter,
    });
    expect(readParameter).toHaveBeenCalledTimes(1);
  });

  it('leaves the song unanswered when the credential is refused, whatever the body carries', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const { found, writtenEvent } = await lookUpInWideEvent([ISRC], {
      fetcher: refusedTokenThenSearch,
      state: freshState(),
    });
    expect(found).toStrictEqual({ kind: 'unanswered' });
    expect(writtenEvent).not.toHaveProperty(['spotify.failure']);
  });

  it('leaves the song unanswered when the grant is malformed', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const { found, writtenEvent } = await lookUpInWideEvent([ISRC], {
      fetcher: () => Promise.resolve(jsonResponse({ nothing: 'useful' })),
      state: freshState(),
    });
    expect(found).toStrictEqual({ kind: 'unanswered' });
    expect(writtenEvent).not.toHaveProperty(['spotify.failure']);
  });

  it('leaves the song unanswered when the search is refused, even carrying a track it will not use', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const found = await lookUpSpotifyTrack([ISRC], {
      fetcher: tokenThenRefusedSearch,
      state: freshState(),
    });
    expect(found).toStrictEqual({ kind: 'unanswered' });
  });

  it('says the track is absent when Spotify carries no track for that ISRC', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const found = await lookUpSpotifyTrack([ISRC], {
      fetcher: tokenThenSearch([]),
      state: freshState(),
    });
    expect(found).toStrictEqual({ kind: 'absent' });
  });

  it('leaves the song unanswered when the parameter store refuses, rather than failing the write', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS_PARAMETER', PARAMETER_NAME);
    const { found, writtenEvent } = await lookUpInWideEvent([ISRC], {
      fetcher: tokenThenSearch([{ id: TRACK_ID }]),
      state: freshState(),
      readParameter: () => Promise.reject(new Error('ParameterNotFound')),
    });
    expect(found).toStrictEqual({ kind: 'unanswered' });
    expect(writtenEvent).toMatchObject({
      'spotify.failure': ['Error'],
      'spotify.failure_code': [],
      'spotify.failure_stack': [expect.stringContaining('spotify.adapter.test.ts')],
    });
    expect(JSON.stringify(writtenEvent)).not.toContain('ParameterNotFound');
  });

  it('leaves the song unanswered when the network itself fails', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const { found, writtenEvent } = await lookUpInWideEvent([ISRC], {
      fetcher: () => Promise.reject(new Error('getaddrinfo ENOTFOUND')),
      state: freshState(),
    });
    expect(found).toStrictEqual({ kind: 'unanswered' });
    expect(writtenEvent).toMatchObject({ 'spotify.failure': [expect.any(String)] });
  });

  it('leaves the song unanswered when a response body is not the json it claims', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const { found, writtenEvent } = await lookUpInWideEvent([ISRC], {
      fetcher: () => Promise.resolve(new Response('<html>nope', { status: 200 })),
      state: freshState(),
    });
    expect(found).toStrictEqual({ kind: 'unanswered' });
    expect(writtenEvent).toMatchObject({ 'spotify.failure': [expect.any(String)] });
  });

  it('records both calls and their statuses on the wide event', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const { writtenEvent } = await lookUpInWideEvent([ISRC], {
      fetcher: tokenThenRefusedSearch,
      state: freshState(),
    });
    expect(writtenEvent).toMatchObject({
      'spotify.calls': 2,
      'spotify.token_status_code': 200,
      'spotify.status_code': 429,
    });
  });

  it('falls back to its own state and clock when the caller names neither', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const found = await lookUpSpotifyTrack([ISRC], {
      fetcher: tokenThenSearch([{ id: TRACK_ID }]),
    });
    expect(found).toStrictEqual({ kind: 'found', trackId: TRACK_ID });
  });

  it('falls back to the platform fetch when the caller names no fetcher', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    const platformFetch = vi.fn(tokenThenSearch([{ id: TRACK_ID }]));
    vi.stubGlobal('fetch', platformFetch);
    try {
      const found = await lookUpSpotifyTrack([ISRC], { state: freshState() });
      expect(found).toStrictEqual({ kind: 'found', trackId: TRACK_ID });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('readSpotifyCredentials', () => {
  it('hands the pair to a caller that signs its own calls', async () => {
    vi.stubEnv('SPOTIFY_CREDENTIALS', 'id-1:secret-1');
    expect(await readSpotifyCredentials()).toStrictEqual({
      clientId: 'id-1',
      clientSecret: 'secret-1',
    });
  });

  it('answers none when no credential is configured', async () => {
    expect(await readSpotifyCredentials({ state: freshState() })).toBeNull();
  });
});
