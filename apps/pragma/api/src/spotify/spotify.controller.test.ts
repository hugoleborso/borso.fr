import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { buildAuthenticatedApp, jsonRequest, readJson } from '../../../test/auth-utils';
import { testDatabase, truncateAllTables } from '../../../test/database-utils';
import { answerGrant, buildFakeSpotify, FAKE_REDIRECT_URI } from '../../../test/spotify-utils';
import { createApp } from '../app';
import type { TaggedFailure } from '../helpers/observability/error-reporting.adapter';
import { songTable } from '../songs/songs.schema';
import { spotifyConnectionTable } from './spotify.schema';
import { SPOTIFY_STATE_TTL_MS } from './spotify-state.utils';

const CONNECTION_PATH = '/api/spotify/connection';
const AUTHORIZATION_PATH = '/api/spotify/authorization';
const NOW = Date.parse('2026-12-26T10:00:00.000Z');
const authorizationSchema = z.object({ authorizeUrl: z.string() }).strict();

type FakeSpotify = ReturnType<typeof buildFakeSpotify>;

async function openBand(spotify: FakeSpotify = buildFakeSpotify()) {
  const { cookieHeader, memberId } = await buildAuthenticatedApp();
  const reportFailure = vi.fn<(failure: TaggedFailure) => void>();
  const clock = { now: NOW };
  const appOver = (fake: FakeSpotify) =>
    createApp({ spotify: { ...fake.options, now: () => clock.now, reportFailure } });
  const app = appOver(spotify);
  const startAuthorization = async (): Promise<URL> => {
    const answer = await jsonRequest(app, AUTHORIZATION_PATH, { method: 'POST', cookieHeader });
    return new URL((await readJson(answer, authorizationSchema)).authorizeUrl);
  };
  const readState = async () => (await startAuthorization()).searchParams.get('state') ?? '';
  const returnWith = async (query: Record<string, string>, target = app) =>
    await jsonRequest(target, `/api/spotify/callback?${new URLSearchParams(query).toString()}`);
  const connect = async (fake: FakeSpotify = spotify) =>
    await returnWith({ code: 'code-1', state: await readState() }, appOver(fake));
  const readConnection = async () => {
    const answer = await jsonRequest(app, CONNECTION_PATH, { cookieHeader });
    const view: unknown = await answer.json();
    return view;
  };
  return {
    app,
    appOver,
    clock,
    connect,
    cookieHeader,
    memberId,
    readConnection,
    readState,
    reportFailure,
    returnWith,
    startAuthorization,
  };
}

async function readStoredConnections() {
  return await testDatabase().select().from(spotifyConnectionTable);
}

function expectReturnToBand(answer: Response, outcome: string): void {
  expect(answer.status).toBe(302);
  expect(answer.headers.get('location')).toBe(`http://localhost/band?spotify=${outcome}`);
}

const NONE_CONNECTED = { status: 'none', accountId: null, accountName: null };

beforeEach(async () => {
  await truncateAllTables(testDatabase());
  vi.stubEnv('SPOTIFY_REDIRECT_URI', FAKE_REDIRECT_URI);
  vi.stubEnv('SPOTIFY_CREDENTIALS', '');
  vi.stubEnv('SPOTIFY_CREDENTIALS_PARAMETER', '');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

// @FollowsBlueprint test-back-e2e
describe('the Spotify connection (back-e2e)', () => {
  it('keeps the view and the start behind a session', async () => {
    const { app } = await openBand();
    expect((await jsonRequest(app, CONNECTION_PATH)).status).toBe(401);
    expect((await jsonRequest(app, AUTHORIZATION_PATH, { method: 'POST' })).status).toBe(401);
  });

  it('sends the member to Spotify with the registered return address', async () => {
    const { startAuthorization } = await openBand();
    const address = await startAuthorization();
    expect(address.origin).toBe('https://accounts.spotify.com');
    expect(address.searchParams.get('client_id')).toBe('client-1');
    expect(address.searchParams.get('redirect_uri')).toBe(FAKE_REDIRECT_URI);
  });

  it('is unavailable with no registered address, and with no credential', async () => {
    const band = await openBand();
    vi.stubEnv('SPOTIFY_REDIRECT_URI', '');
    expect(await band.readConnection()).toStrictEqual({ ...NONE_CONNECTED, status: 'unavailable' });

    vi.stubEnv('SPOTIFY_REDIRECT_URI', FAKE_REDIRECT_URI);
    const app = createApp({ spotify: { state: { token: null, credentials: null } } });
    const { cookieHeader } = band;
    const view: unknown = await (await jsonRequest(app, CONNECTION_PATH, { cookieHeader })).json();
    expect(view).toStrictEqual({ ...NONE_CONNECTED, status: 'unavailable' });
    const start = await jsonRequest(app, AUTHORIZATION_PATH, { method: 'POST', cookieHeader });
    expect(start.status).toBe(409);
    expect(await start.json()).toStrictEqual({ error: 'spotify-unavailable' });
  });

  it('connects the account from a return that carries no session, and asks about the songs', async () => {
    await testDatabase()
      .insert(songTable)
      .values({ title: 'Get Lucky', status: 'idea', isrcs: JSON.stringify(['USQX91300108']) });
    const band = await openBand();
    expect(await band.readConnection()).toStrictEqual(NONE_CONNECTED);

    expectReturnToBand(await band.connect(), 'connected');

    expect(await band.readConnection()).toStrictEqual({
      status: 'connected',
      accountId: 'account-1',
      accountName: 'Hugo B.',
    });
    expect(await readStoredConnections()).toStrictEqual([
      {
        id: 1,
        accountId: 'account-1',
        accountName: 'Hugo B.',
        refreshToken: 'refresh-1',
        authorizedAt: new Date(NOW),
        refusedAt: null,
      },
    ]);
    const songs = await testDatabase()
      .select({ track: songTable.spotifyTrackId, checkedAt: songTable.spotifyCheckedAt })
      .from(songTable);
    expect(songs).toStrictEqual([{ track: 'track-1', checkedAt: new Date(NOW) }]);
    expect(band.reportFailure).not.toHaveBeenCalled();
  });

  it('replaces the account of the one row, and lifts a refusal', async () => {
    const band = await openBand();
    await band.connect();
    await testDatabase()
      .update(spotifyConnectionTable)
      .set({ refusedAt: new Date(NOW) });
    expect(await band.readConnection()).toMatchObject({ status: 'expired' });

    await band.connect(
      buildFakeSpotify({
        exchange: () => answerGrant('access-2', 'refresh-2'),
        profile: () => Response.json({ id: 'account-2' }),
      }),
    );

    expect(await readStoredConnections()).toMatchObject([
      { accountId: 'account-2', accountName: null, refreshToken: 'refresh-2', refusedAt: null },
    ]);
    expect(await band.readConnection()).toMatchObject({ status: 'connected' });
  });

  it('stores nothing when the member declines, and reports nothing', async () => {
    const spotify = buildFakeSpotify();
    const band = await openBand(spotify);
    const answer = await band.returnWith({ error: 'access_denied', state: await band.readState() });
    expectReturnToBand(answer, 'declined');
    expect(spotify.calls).toStrictEqual([]);
    expect(await readStoredConnections()).toStrictEqual([]);
    expect(band.reportFailure).not.toHaveBeenCalled();
  });

  it('refuses a forged and an expired state before it calls Spotify', async () => {
    const spotify = buildFakeSpotify();
    const band = await openBand(spotify);
    const state = await band.readState();
    expectReturnToBand(await band.returnWith({ code: 'code-1', state: `x${state}` }), 'failed');
    band.clock.now = NOW + SPOTIFY_STATE_TTL_MS;
    expectReturnToBand(await band.returnWith({ code: 'code-1', state }), 'failed');

    expect(spotify.calls).toStrictEqual([]);
    expect(await readStoredConnections()).toStrictEqual([]);
    expect(band.reportFailure.mock.calls.map(([failure]) => failure)).toStrictEqual([
      { name: 'spotify-callback-failed', tags: { reason: 'state-bad-signature' } },
      { name: 'spotify-callback-failed', tags: { reason: 'state-expired' } },
    ]);
  });

  it('returns to the Band tab from an address that is no return of Spotify', async () => {
    const band = await openBand();
    expectReturnToBand(await band.returnWith({ code: 'code-1' }), 'failed');
    expect(band.reportFailure).not.toHaveBeenCalled();
  });

  it.each([
    [
      'code-refused',
      { exchange: () => Response.json({ error: 'invalid_grant' }, { status: 400 }) },
    ],
    ['no-refresh-token', { exchange: () => answerGrant('access-1') }],
    ['profile-refused', { profile: () => Response.json({}, { status: 403 }) }],
  ])('keeps the former connection and reports once on %s', async (reason, refusal) => {
    const band = await openBand();
    await band.connect();
    const before = await readStoredConnections();

    expectReturnToBand(await band.connect(buildFakeSpotify(refusal)), 'failed');

    expect(await readStoredConnections()).toStrictEqual(before);
    expect(band.reportFailure.mock.calls).toStrictEqual([
      [{ name: 'spotify-callback-failed', tags: { reason } }],
    ]);
  });

  it('reports an approval Spotify itself could not finish, and one it can no longer exchange', async () => {
    const band = await openBand();
    const state = await band.readState();
    expectReturnToBand(await band.returnWith({ error: 'server_error', state }), 'failed');
    vi.stubEnv('SPOTIFY_REDIRECT_URI', '');
    expectReturnToBand(await band.returnWith({ code: 'code-1', state }), 'failed');
    expect(band.reportFailure.mock.calls.map(([failure]) => failure.tags.reason)).toStrictEqual([
      'approval-refused',
      'spotify-unavailable',
    ]);
  });

  it('writes the decision on the wide event, and no secret, name or state there or in an answer', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const band = await openBand();
    const state = await band.readState();
    const answer = await band.returnWith({ code: 'the-code', state });
    const view = JSON.stringify(await band.readConnection());
    const lines = write.mock.calls.map(([line]) => String(line));

    const callbackEvent: unknown = JSON.parse(
      lines.find((line) => line.includes('spotify_connection.outcome')) ?? '{}',
    );
    expect(callbackEvent).toMatchObject({
      'member.id': band.memberId,
      'spotify_connection.status': 'connected',
      'spotify_connection.outcome': 'connected',
      'spotify_connection.account_changed': false,
      'spotify_lookup.asked': 0,
      'spotify.calls': 2,
    });
    const said = [...lines, view, answer.headers.get('location'), await answer.text()].join('\n');
    for (const secret of ['refresh-1', 'access-1', 'the-code', 'client-secret-1', state]) {
      expect(said).not.toContain(secret);
    }
    expect(lines.join('\n')).not.toContain('Hugo B.');
  });
});
