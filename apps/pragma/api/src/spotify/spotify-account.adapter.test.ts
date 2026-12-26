/**
 * @vitest-environment node
 */

// @FollowsBlueprint test-node-adapter

import { afterEach, describe, expect, it, vi } from 'vitest';
import { runInWideEvent } from '../helpers/observability/wide-event.adapter';
import type { ExternalFetcher } from '../songs/spotify.adapter';
import {
  addPlaylistItems,
  createPlaylist,
  exchangeCode,
  findHeldAccessToken,
  holdAccessToken,
  readProfile,
  refreshAccessToken,
  renamePlaylist,
  replacePlaylistItems,
  type SpotifyAccountState,
} from './spotify-account.adapter';

const NOW = 1_700_000_000_000;
const CREDENTIALS = { clientId: 'client-1', clientSecret: 'secret-1' };
const GRANT = { access_token: 'access-1', expires_in: 3_600 };
const TOKEN = { accessToken: 'access-1', expiresAtMillis: NOW + 3_540_000 };
const REDIRECT_URI = 'https://pragma-music.fr/api/spotify/callback';
const REFUSED = { kind: 'refused' };

function answerWith(body: unknown, status = 200) {
  return vi.fn<ExternalFetcher>(() => Promise.resolve(Response.json(body, { status })));
}

const failToAnswer: ExternalFetcher = () => Promise.reject(new TypeError('fetch failed'));
const answerWithAPage: ExternalFetcher = () => Promise.resolve(new Response('<html>'));

async function recordEvent<Answer>(work: () => Promise<Answer>) {
  const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  const answer = await runInWideEvent({}, work);
  const writtenEvent: unknown = JSON.parse(String(write.mock.calls[0]?.[0]));
  return { answer, writtenEvent };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('exchangeCode', () => {
  it('sends the code and the redirect address as a form, and the secret as basic authorisation', async () => {
    const fetcher = answerWith({ ...GRANT, refresh_token: 'refresh-1' });
    const { answer, writtenEvent } = await recordEvent(
      async () =>
        await exchangeCode({ code: 'code-1', redirectUri: REDIRECT_URI }, CREDENTIALS, {
          fetcher,
          now: () => NOW,
        }),
    );
    expect(answer).toStrictEqual({ kind: 'ok', token: TOKEN, refreshToken: 'refresh-1' });
    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(url).toBe('https://accounts.spotify.com/api/token');
    expect(init).toMatchObject({
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from('client-1:secret-1').toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: 'code-1',
        redirect_uri: REDIRECT_URI,
      }).toString(),
    });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(writtenEvent).toMatchObject({
      'spotify.calls': 1,
      'spotify.failures': 0,
      'spotify.token_status_code': 200,
    });
  });
});

describe('refreshAccessToken', () => {
  it('sends the refresh token, and tells an ended grant from a refusal', async () => {
    const fetcher = answerWith({ error: 'invalid_grant' }, 400);
    expect(await refreshAccessToken('refresh-1', CREDENTIALS, { fetcher })).toStrictEqual({
      kind: 'invalid-grant',
    });
    expect(fetcher.mock.calls[0]?.[1].body).toBe(
      'grant_type=refresh_token&refresh_token=refresh-1',
    );
    expect(
      await refreshAccessToken('refresh-1', CREDENTIALS, { fetcher: answerWith({}, 429) }),
    ).toStrictEqual(REFUSED);
  });

  it('refuses rather than throws when the call fails, and says what failed', async () => {
    const { answer, writtenEvent } = await recordEvent(
      async () => await refreshAccessToken('refresh-1', CREDENTIALS, { fetcher: failToAnswer }),
    );
    expect(answer).toStrictEqual(REFUSED);
    expect(writtenEvent).toMatchObject({
      'spotify.failure': ['TypeError'],
      'spotify.failures': 1,
      'spotify.failure_stack': [expect.stringContaining('spotify-account.adapter.test')],
    });
  });

  it('calls the origin the environment names, through the global fetch and the real clock', async () => {
    vi.stubEnv('SPOTIFY_ACCOUNTS_ORIGIN', 'http://localhost:3008/accounts');
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
    const fetcher = answerWith(GRANT);
    vi.stubGlobal('fetch', fetcher);
    expect(await refreshAccessToken('refresh-1', CREDENTIALS, {})).toStrictEqual({
      kind: 'ok',
      token: TOKEN,
      refreshToken: null,
    });
    expect(fetcher.mock.calls[0]?.[0]).toBe('http://localhost:3008/accounts/api/token');
  });
});

describe('readProfile', () => {
  it('reads who approved, as the bearer of the access token', async () => {
    const fetcher = answerWith({ id: 'user-1', display_name: 'Hugo B.' });
    const { answer, writtenEvent } = await recordEvent(
      async () => await readProfile('access-1', { fetcher }),
    );
    expect(answer).toStrictEqual({ kind: 'ok', accountId: 'user-1', accountName: 'Hugo B.' });
    expect(fetcher.mock.calls[0]?.[0]).toBe('https://api.spotify.com/v1/me');
    expect(fetcher.mock.calls[0]?.[1].headers).toStrictEqual({
      Authorization: 'Bearer access-1',
      Accept: 'application/json',
    });
    expect(writtenEvent).toMatchObject({ 'spotify.status_code': 200 });
  });

  it('refuses an answer that is not JSON', async () => {
    expect(await readProfile('access-1', { fetcher: answerWithAPage })).toStrictEqual(REFUSED);
  });
});

function readCall(fetcher: ReturnType<typeof answerWith>) {
  const [url, init] = fetcher.mock.calls[0] ?? [];
  const body: unknown = JSON.parse(typeof init?.body === 'string' ? init.body : 'null');
  return { url, method: init?.method, headers: init?.headers, body };
}

const BEARER_HEADERS = {
  Authorization: 'Bearer access-1',
  Accept: 'application/json',
  'Content-Type': 'application/json',
};

describe('createPlaylist', () => {
  it('creates a public playlist, as the bearer of the access token', async () => {
    const fetcher = answerWith({ id: 'playlist-1' }, 201);
    expect(await createPlaylist('Concert', 'access-1', { fetcher })).toStrictEqual({
      kind: 'ok',
      playlistId: 'playlist-1',
    });
    expect(readCall(fetcher)).toStrictEqual({
      url: 'https://api.spotify.com/v1/me/playlists',
      method: 'POST',
      headers: BEARER_HEADERS,
      body: { name: 'Concert', public: true },
    });
  });

  it('refuses when the call fails', async () => {
    expect(await createPlaylist('Concert', 'access-1', { fetcher: failToAnswer })).toStrictEqual(
      REFUSED,
    );
  });
});

async function rename(fetcher: ExternalFetcher) {
  return await renamePlaylist({ id: 'playlist-1', name: 'Concert' }, 'access-1', { fetcher });
}

describe('the edits of a playlist', () => {
  const oneTrack = { playlistId: 'play/list', trackUris: ['spotify:track:one'] };

  it('renames it, and reads the empty answer Spotify gives', async () => {
    const fetcher = vi.fn<ExternalFetcher>(() => Promise.resolve(new Response(null)));
    const { answer, writtenEvent } = await recordEvent(
      async () =>
        await renamePlaylist({ id: 'play/list', name: 'Concert' }, 'access-1', { fetcher }),
    );
    expect(answer).toStrictEqual({ kind: 'ok' });
    expect(readCall(fetcher)).toStrictEqual({
      url: 'https://api.spotify.com/v1/playlists/play%2Flist',
      method: 'PUT',
      headers: BEARER_HEADERS,
      body: { name: 'Concert' },
    });
    expect(writtenEvent).toMatchObject({ 'spotify.calls': 1, 'spotify.status_code': 200 });
  });

  it('replaces the items with a PUT and adds more with a POST', async () => {
    const url = 'https://api.spotify.com/v1/playlists/play%2Flist/items';
    const body = { uris: ['spotify:track:one'] };
    const replacing = answerWith({}, 201);
    expect(await replacePlaylistItems(oneTrack, 'access-1', { fetcher: replacing })).toStrictEqual({
      kind: 'ok',
    });
    expect(readCall(replacing)).toMatchObject({ url, method: 'PUT', body });
    const adding = answerWith({}, 201);
    expect(await addPlaylistItems(oneTrack, 'access-1', { fetcher: adding })).toStrictEqual({
      kind: 'ok',
    });
    expect(readCall(adding)).toMatchObject({ url, method: 'POST', body });
  });

  it('reads the whole answer, so the connection is free for the next call', async () => {
    const response = Response.json({ snapshot_id: 'snapshot-1' });
    await rename(() => Promise.resolve(response));
    expect(response.bodyUsed).toBe(true);
  });

  it('tells a removed playlist from a refusal and from a failed call', async () => {
    expect(
      await rename(() => Promise.resolve(new Response('gone', { status: 404 }))),
    ).toStrictEqual({ kind: 'gone' });
    expect(await rename(answerWith({}, 429))).toStrictEqual(REFUSED);
    expect(await rename(failToAnswer)).toStrictEqual(REFUSED);
  });
});

describe('the limit of a call', () => {
  it('is cut by the budget the caller hands in', async () => {
    const budget = new AbortController();
    const fetcher = answerWith({ id: 'user-1' });
    await readProfile('access-1', { fetcher, signal: budget.signal });
    const signal = fetcher.mock.calls[0]?.[1].signal;
    expect(signal?.aborted).toBe(false);
    budget.abort();
    expect(signal?.aborted).toBe(true);
  });

  it('is cut by its own timeout too, whatever is left of the budget', async () => {
    const timeout = new AbortController();
    const limit = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal);
    const fetcher = answerWith({ id: 'user-1' });
    await readProfile('access-1', { fetcher, signal: new AbortController().signal });
    timeout.abort();
    expect(limit).toHaveBeenCalledWith(4_000);
    expect(fetcher.mock.calls[0]?.[1].signal?.aborted).toBe(true);
  });
});

describe('the held access token', () => {
  it('is answered for its own refresh token until it expires', () => {
    const accountState: SpotifyAccountState = { held: null };
    expect(findHeldAccessToken('refresh-1', { accountState, now: () => NOW })).toBeNull();
    holdAccessToken({ refreshToken: 'refresh-1', token: TOKEN }, { accountState });
    expect(findHeldAccessToken('refresh-1', { accountState, now: () => NOW })).toBe('access-1');
    expect(
      findHeldAccessToken('refresh-1', { accountState, now: () => TOKEN.expiresAtMillis }),
    ).toBeNull();
  });

  it('is kept by the instance when no state is passed', () => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
    holdAccessToken({ refreshToken: 'refresh-of-instance', token: TOKEN }, {});
    expect(findHeldAccessToken('refresh-of-instance', {})).toBe('access-1');
    expect(findHeldAccessToken('refresh-of-instance', { accountState: { held: null } })).toBeNull();
  });
});
