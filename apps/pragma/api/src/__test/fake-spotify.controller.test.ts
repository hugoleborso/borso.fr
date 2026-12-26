import type { Hono } from 'hono';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { buildAuthenticatedApp, jsonRequest, readJson } from '../../../test/auth-utils';
import { testDatabase, truncateAllTables } from '../../../test/database-utils';
import { createApp } from '../app';
import { listSetlists } from '../setlists/setlists.repository';
import { listSongsNewestFirst } from '../songs/songs.repository';
import { buildFakeSpotifyEnvironment } from './fake-spotify.core';
import { seedPreviewFixture } from './test-seed.service';

const ORIGIN = 'http://localhost';
const FAKE_PATH = '/api/__test/spotify';
const PLAYLIST_NAME = 'Set principal';
const authorizationSchema = z.object({ authorizeUrl: z.string() });
const playlistsSchema = z.object({
  playlists: z.array(
    z.object({
      id: z.string(),
      accountId: z.string(),
      name: z.string(),
      isPublic: z.boolean(),
      trackUris: z.array(z.string()),
    }),
  ),
});
const exportSchema = z.object({
  setlist: z.object({ spotifyPlaylist: z.object({ id: z.string() }) }),
});

async function openSeededBand() {
  await seedPreviewFixture(new Date(), ORIGIN);
  const { cookieHeader } = await buildAuthenticatedApp();
  const app: Hono = createApp({
    spotify: {
      fetcher: async (url, init) => await app.request(url, init),
      state: { token: null, credentials: null },
      accountState: { held: null },
      reportFailure: vi.fn(),
    },
  });
  const readStatus = async () => {
    const answer = await jsonRequest(app, '/api/spotify/connection', { cookieHeader });
    const view: unknown = await answer.json();
    return view;
  };
  const openApprovalPage = async () => {
    const answer = await jsonRequest(app, '/api/spotify/authorization', {
      method: 'POST',
      cookieHeader,
    });
    const { authorizeUrl } = await readJson(answer, authorizationSchema);
    const page = await (await app.request(authorizeUrl)).text();
    const links = [...page.matchAll(/href="([^"]+)"/g)];
    return links.map(([, address = '']) => address.replaceAll('&amp;', '&'));
  };
  const exportSetlist = async (setlistId: string) =>
    await jsonRequest(app, `/api/setlists/${setlistId}/spotify-playlist`, {
      method: 'PUT',
      cookieHeader,
      body: { name: PLAYLIST_NAME },
    });
  return { app, exportSetlist, openApprovalPage, readStatus };
}

beforeEach(async () => {
  await truncateAllTables(testDatabase());
  vi.stubEnv('ALLOW_TEST_SEED', '1');
  for (const [name, value] of Object.entries(buildFakeSpotifyEnvironment(ORIGIN))) {
    vi.stubEnv(name, value);
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
});

// @FollowsBlueprint test-back-e2e
describe('__test/fake-spotify.controller (back-e2e)', () => {
  it('carries a member from the approval page to a playlist in the order of the seeded set', async () => {
    const band = await openSeededBand();
    expect((await listSongsNewestFirst()).map((song) => song.spotifyCheckedAt)).toStrictEqual(
      Array.from({ length: 6 }, () => null),
    );
    const [approval = ''] = await band.openApprovalPage();
    const returned = await band.app.request(approval);
    expect(returned.headers.get('location')).toBe(`${ORIGIN}/band?spotify=connected`);
    expect(await band.readStatus()).toStrictEqual({
      status: 'connected',
      accountId: 'fake-account-hugo',
      accountName: 'Hugo B.',
    });

    const setlist = (await listSetlists()).find(({ name }) => name === PLAYLIST_NAME);
    if (setlist === undefined) throw new Error('the seed wrote no setlist');
    const exported = await band.exportSetlist(setlist.id);
    expect(exported.status).toBe(200);
    const { spotifyPlaylist } = (await readJson(exported, exportSchema)).setlist;
    expect((await band.exportSetlist(setlist.id)).status).toBe(200);
    const listed = await readJson(
      await band.app.request(`${FAKE_PATH}/playlists`),
      playlistsSchema,
    );
    expect(listed.playlists).toStrictEqual([
      {
        id: spotifyPlaylist.id,
        accountId: 'fake-account-hugo',
        name: PLAYLIST_NAME,
        isPublic: true,
        trackUris: [
          'spotify:track:ZZPRG26000010000000000',
          'spotify:track:ZZPRG26000020000000000',
          'spotify:track:ZZPRG26000030000000000',
          'spotify:track:PastedLastCall00000000',
        ],
      },
    ]);
  });

  it('returns a member who declines to the Band tab with nothing connected', async () => {
    const band = await openSeededBand();
    const returned = await band.app.request((await band.openApprovalPage()).at(-1) ?? '');
    expect(returned.headers.get('location')).toBe(`${ORIGIN}/band?spotify=declined`);
    expect(await band.readStatus()).toMatchObject({ status: 'none' });
  });

  it('sends nobody to an address that is not the registered one', async () => {
    const { app } = await openSeededBand();
    const query = new URLSearchParams({ redirect_uri: 'javascript:alert(1)', state: 's' });
    const answer = await app.request(`${FAKE_PATH}/authorize?${query.toString()}`);
    expect(answer.status).toBe(400);
    expect(await answer.text()).not.toContain('javascript');
  });

  it('sets the connection a validator asks for', async () => {
    const band = await openSeededBand();
    for (const status of ['connected', 'expired', 'none'] as const) {
      const answer = await jsonRequest(band.app, `${FAKE_PATH}/connection`, {
        method: 'POST',
        body: { status },
      });
      expect(answer.status).toBe(200);
      expect(await band.readStatus()).toMatchObject({ status });
    }
  });
});
