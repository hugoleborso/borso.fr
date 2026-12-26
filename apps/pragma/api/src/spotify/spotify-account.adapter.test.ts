/**
 * @vitest-environment node
 */

// @FollowsBlueprint test-node-adapter

import { afterEach, describe, expect, it, vi } from 'vitest';
import { runInWideEvent } from '../helpers/observability/wide-event.adapter';
import type { ExternalFetcher } from '../songs/spotify.adapter';
import {
  exchangeCode,
  findHeldAccessToken,
  holdAccessToken,
  readProfile,
  refreshAccessToken,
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
