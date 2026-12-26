import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testDatabase, truncateAllTables } from '../../../test/database-utils';
import { answerGrant, buildFakeSpotify, FAKE_REDIRECT_URI } from '../../../test/spotify-utils';
import { openConnectionAccess } from './spotify-access.service';
import { saveConnection } from './spotify.repository';
import { spotifyConnectionTable } from './spotify.schema';

const NOW = new Date('2026-12-26T10:00:00.000Z');
const LONG_AGO = new Date('2026-01-01T10:00:00.000Z');
const OPEN = { kind: 'open', accountId: 'account-1' };

async function storeConnection(refreshToken = 'refresh-1', accountId = 'account-1') {
  await saveConnection({ accountId, accountName: 'Hugo B.', refreshToken, authorizedAt: NOW });
}

async function readStored() {
  const rows = await testDatabase().select().from(spotifyConnectionTable);
  return rows[0];
}

function answerEndedGrant(): Response {
  return Response.json({ error: 'invalid_grant' }, { status: 400 });
}

beforeEach(async () => {
  await truncateAllTables(testDatabase());
  vi.stubEnv('SPOTIFY_REDIRECT_URI', FAKE_REDIRECT_URI);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

// @FollowsBlueprint test-back-e2e
describe('openConnectionAccess (back-e2e)', () => {
  it('refuses with no connection, and where Spotify knows no return address', async () => {
    const { options, calls } = buildFakeSpotify();
    const refusal = { kind: 'spotify-not-connected' };
    expect(await openConnectionAccess({ now: NOW, options })).toStrictEqual(refusal);
    await storeConnection();
    vi.stubEnv('SPOTIFY_REDIRECT_URI', '');
    expect(await openConnectionAccess({ now: NOW, options })).toStrictEqual(refusal);
    expect(calls).toStrictEqual([]);
  });

  it('refuses a connection 180 days old without asking Spotify', async () => {
    await saveConnection({
      accountId: 'account-1',
      accountName: null,
      refreshToken: 'refresh-1',
      authorizedAt: LONG_AGO,
    });
    const { options, calls } = buildFakeSpotify();
    expect(await openConnectionAccess({ now: NOW, options })).toStrictEqual({
      kind: 'spotify-connection-expired',
    });
    expect(calls).toStrictEqual([]);
  });

  it('refreshes once, keeps the refresh token Spotify did not rotate, then uses the held token', async () => {
    await storeConnection();
    const { options, calls } = buildFakeSpotify();
    const access = { ...OPEN, accessToken: 'access-refreshed' };
    expect(await openConnectionAccess({ now: NOW, options })).toStrictEqual(access);
    expect(await openConnectionAccess({ now: NOW, options })).toStrictEqual(access);
    expect(calls).toStrictEqual(['refresh_token']);
    expect((await readStored())?.refreshToken).toBe('refresh-1');
  });

  it('stores a rotated refresh token, and holds the access token under it', async () => {
    await storeConnection();
    const { options, calls } = buildFakeSpotify({
      refresh: () => answerGrant('access-2', 'refresh-2'),
    });
    await openConnectionAccess({ now: NOW, options });
    expect((await readStored())?.refreshToken).toBe('refresh-2');
    await openConnectionAccess({ now: NOW, options });
    expect(calls).toStrictEqual(['refresh_token']);
  });

  it('keeps one of the tokens two refreshes received at once, and opens for both', async () => {
    await storeConnection();
    let arrived = 0;
    const arrivals = new EventTarget();
    const bothArrived = new Promise((resolve) => {
      arrivals.addEventListener('both', resolve);
    });
    const refreshAs = (name: string) =>
      buildFakeSpotify({
        refresh: async () => {
          arrived += 1;
          if (arrived === 2) arrivals.dispatchEvent(new Event('both'));
          await bothArrived;
          return answerGrant(`access-${name}`, `refresh-${name}`);
        },
      });
    const [first, second] = await Promise.all(
      [refreshAs('a'), refreshAs('b')].map(
        async ({ options }) => await openConnectionAccess({ now: NOW, options }),
      ),
    );
    expect(first).toStrictEqual({ ...OPEN, accessToken: 'access-a' });
    expect(second).toStrictEqual({ ...OPEN, accessToken: 'access-b' });
    expect(['refresh-a', 'refresh-b']).toContain((await readStored())?.refreshToken);
    expect(arrived).toBe(2);
  });

  it('expires the connection when Spotify ended the token', async () => {
    await storeConnection();
    const { options } = buildFakeSpotify({ refresh: answerEndedGrant });
    expect(await openConnectionAccess({ now: NOW, options })).toStrictEqual({
      kind: 'spotify-connection-expired',
    });
    expect((await readStored())?.refusedAt).toStrictEqual(NOW);
  });

  it('starts again from the stored token when the one it used was replaced meanwhile', async () => {
    await storeConnection();
    const { options, calls } = buildFakeSpotify({
      refresh: async (refreshToken) => {
        if (refreshToken === 'refresh-2') return answerGrant('access-2');
        await storeConnection('refresh-2');
        return answerEndedGrant();
      },
    });
    expect(await openConnectionAccess({ now: NOW, options })).toStrictEqual({
      ...OPEN,
      accessToken: 'access-2',
    });
    expect(calls).toStrictEqual(['refresh_token', 'refresh_token']);
    expect((await readStored())?.refusedAt).toBeNull();
  });

  it('never opens the former account when another one was connected during the refresh', async () => {
    await storeConnection();
    const { options } = buildFakeSpotify({
      refresh: async (refreshToken) => {
        if (refreshToken === 'refresh-of-2') return answerGrant('access-of-2');
        await storeConnection('refresh-of-2', 'account-2');
        return answerGrant('access-of-1', 'refresh-of-1');
      },
    });
    expect(await openConnectionAccess({ now: NOW, options })).toStrictEqual({
      kind: 'open',
      accountId: 'account-2',
      accessToken: 'access-of-2',
    });
    expect((await readStored())?.refreshToken).toBe('refresh-of-2');
  });

  it('gives up as a refusal when the token is replaced a second time', async () => {
    await storeConnection();
    let replaced = 1;
    const { options, calls } = buildFakeSpotify({
      refresh: async () => {
        replaced += 1;
        await storeConnection(`refresh-${String(replaced)}`);
        return answerEndedGrant();
      },
    });
    expect(await openConnectionAccess({ now: NOW, options })).toStrictEqual({
      kind: 'spotify-refused',
    });
    expect(calls).toHaveLength(2);
  });

  it('leaves the connection as it is when Spotify does not answer', async () => {
    await storeConnection();
    const { options } = buildFakeSpotify({
      refresh: () => Response.json({}, { status: 503 }),
    });
    expect(await openConnectionAccess({ now: NOW, options })).toStrictEqual({
      kind: 'spotify-refused',
    });
    expect(await readStored()).toMatchObject({ refreshToken: 'refresh-1', refusedAt: null });
  });
});
