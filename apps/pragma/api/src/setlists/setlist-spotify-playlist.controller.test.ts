import { EventEmitter, once } from 'node:events';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { buildAuthenticatedApp, jsonRequest } from '../../../test/auth-utils';
import { testDatabase, truncateAllTables } from '../../../test/database-utils';
import {
  answerTracks,
  buildFakeSpotify,
  FAKE_REDIRECT_URI,
  type FakeSpotifyAnswers,
} from '../../../test/spotify-utils';
import { createApp } from '../app';
import type { TaggedFailure } from '../helpers/observability/error-reporting.adapter';
import * as errorReporting from '../helpers/observability/error-reporting.adapter';
import { songTable } from '../songs/songs.schema';
import { saveConnection } from '../spotify/spotify.repository';
import { setlistBreakTable, setlistEntryTable, setlistTable } from './setlists.schema';

const NOW = Date.parse('2026-12-26T10:00:00.000Z');
const CHECKED_AT = new Date('2026-12-20T10:00:00.000Z');
const PLAYLIST_NAME = 'Concert du 12 janvier';
const UNTITLED_NAME = 'Untitled setlist';
const CLAIM_LIFETIME = 20_000;

const exportSchema = z.strictObject({
  setlist: z.object({
    id: z.guid(),
    spotifyPlaylist: z.strictObject({
      id: z.string(),
      accountId: z.string(),
      exportedAt: z.string(),
    }),
  }),
  songs: z.array(
    z.strictObject({
      id: z.guid(),
      spotifyTrackId: z.string().nullable(),
      spotifyCheckedAt: z.string().nullable(),
      sourceTracks: z.array(
        z.object({
          deezerTrackId: z.string(),
          spotifyTrackId: z.string().nullable(),
          spotifyCheckedAt: z.string().nullable(),
        }),
      ),
    }),
  ),
});

type SongSeed = Partial<typeof songTable.$inferInsert>;

const FOUND = { spotifyCheckedAt: CHECKED_AT };
const ABSENT = { spotifyTrackId: null, spotifyCheckedAt: CHECKED_AT };

async function storeSongs(...seeds: SongSeed[]): Promise<string[]> {
  const rows = await testDatabase()
    .insert(songTable)
    .values(
      seeds.map((seed, index) => ({ title: `Song ${String(index)}`, status: 'idea', ...seed })),
    )
    .returning({ id: songTable.id });
  return rows.map((row) => row.id);
}

function sourcedBy(...isrcs: string[]): SongSeed {
  const sourceTracks = isrcs.map((isrc) => ({
    deezerTrackId: `deezer-of-${isrc}`,
    deezerAlbumId: null,
    title: `Track ${isrc}`,
    artist: 'AC/DC',
    durationSeconds: 200,
    isrcs: [isrc],
    spotifyTrackId: null,
    spotifyCheckedAt: null,
  }));
  return { sourceTracks: JSON.stringify(sourceTracks) };
}

async function storeSetlist(songIds: readonly string[]): Promise<string> {
  const [setlist] = await testDatabase()
    .insert(setlistTable)
    .values({ name: PLAYLIST_NAME })
    .returning({ id: setlistTable.id });
  const setlistId = setlist?.id ?? '';
  if (songIds.length === 0) return setlistId;
  await testDatabase()
    .insert(setlistEntryTable)
    .values(songIds.map((songId, position) => ({ setlistId, songId, position })));
  return setlistId;
}

async function storeSetlistOfTracks(...trackIds: string[]): Promise<string> {
  const songs = trackIds.map((spotifyTrackId) => ({ ...FOUND, spotifyTrackId }));
  return await storeSetlist(await storeSongs(...songs));
}

async function connect(accountId = 'account-1'): Promise<void> {
  await saveConnection({
    accountId,
    accountName: 'Hugo B.',
    refreshToken: `refresh-of-${accountId}`,
    authorizedAt: new Date(NOW),
  });
}

async function openBand(overrides: Partial<FakeSpotifyAnswers> = {}) {
  const { cookieHeader } = await buildAuthenticatedApp();
  const spotify = buildFakeSpotify(overrides);
  const reportFailure = vi.fn<(failure: TaggedFailure) => void>();
  const clock = { now: NOW };
  const app = createApp({
    spotify: { ...spotify.options, now: () => clock.now, reportFailure },
  });
  const exportSetlist = async (setlistId: string, untitledName = UNTITLED_NAME) =>
    await jsonRequest(app, `/api/setlists/${setlistId}/spotify-playlist`, {
      method: 'PUT',
      cookieHeader,
      body: { name: untitledName },
    });
  const readExport = async (setlistId: string) => {
    const answer = await exportSetlist(setlistId);
    expect(answer.status).toBe(200);
    return exportSchema.parse(await answer.json());
  };
  return { app, clock, cookieHeader, exportSetlist, readExport, reportFailure, spotify };
}

async function expectRefusal(answer: Response, status: number, error: string): Promise<void> {
  expect(answer.status).toBe(status);
  expect(await answer.json()).toStrictEqual({ error });
}

async function readStoredPlaylist(setlistId: string) {
  const [row] = await testDatabase()
    .select({
      id: setlistTable.spotifyPlaylistId,
      accountId: setlistTable.spotifyPlaylistAccountId,
      exportedAt: setlistTable.spotifyPlaylistExportedAt,
      claimedAt: setlistTable.spotifyPlaylistClaimedAt,
    })
    .from(setlistTable)
    .where(eq(setlistTable.id, setlistId));
  return row;
}

function answerTooManyRequests(): Response {
  return Response.json({}, { status: 429 });
}

const NO_PLAYLIST = { id: null, accountId: null, exportedAt: null, claimedAt: null };

beforeEach(async () => {
  await truncateAllTables(testDatabase());
  vi.stubEnv('SPOTIFY_REDIRECT_URI', FAKE_REDIRECT_URI);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

// @FollowsBlueprint test-back-e2e
describe('PUT /api/setlists/:id/spotify-playlist (back-e2e)', () => {
  it('asks for a session, a name and an identifier', async () => {
    const band = await openBand();
    const setlistId = await storeSetlistOfTracks('one');
    const path = `/api/setlists/${setlistId}/spotify-playlist`;
    const anonymous = await jsonRequest(band.app, path, { method: 'PUT', body: { name: 'x' } });
    expect(anonymous.status).toBe(401);
    expect((await band.exportSetlist(setlistId, ' ')).status).toBe(400);
    expect((await band.exportSetlist('not-an-id')).status).toBe(400);
  });

  it('creates one public playlist of the songs in order, a repeated song twice, breaks skipped', async () => {
    await connect();
    const band = await openBand();
    const [one = '', two = ''] = await storeSongs(
      { ...FOUND, spotifyTrackId: 'one' },
      { ...FOUND, spotifyTrackId: 'two' },
    );
    const setlistId = await storeSetlist([two, one, two]);
    await testDatabase().insert(setlistBreakTable).values({ setlistId, position: 3, label: 'Bar' });

    const answer = await band.readExport(setlistId);

    expect(answer.setlist).toMatchObject({
      id: setlistId,
      spotifyPlaylist: {
        id: 'playlist-1',
        accountId: 'account-1',
        exportedAt: new Date(NOW).toISOString(),
      },
    });
    expect([...band.spotify.playlists]).toStrictEqual([
      [
        'playlist-1',
        {
          name: PLAYLIST_NAME,
          isPublic: true,
          uris: ['spotify:track:two', 'spotify:track:one', 'spotify:track:two'],
        },
      ],
    ]);
    expect(await readStoredPlaylist(setlistId)).toMatchObject({ claimedAt: null });
    expect(band.reportFailure).not.toHaveBeenCalled();
  });

  it('updates the same playlist with the new order and the new name', async () => {
    await connect();
    const band = await openBand();
    const setlistId = await storeSetlistOfTracks('one', 'two');
    await band.readExport(setlistId);
    const setlistEntries = await testDatabase().select().from(setlistEntryTable);
    for (const { id, position } of setlistEntries) {
      await testDatabase()
        .update(setlistEntryTable)
        .set({ position: 1 - position })
        .where(eq(setlistEntryTable.id, id));
    }
    band.clock.now = NOW + 60_000;

    await testDatabase()
      .update(setlistTable)
      .set({ name: 'New name' })
      .where(eq(setlistTable.id, setlistId));

    const { setlist } = await band.readExport(setlistId);

    expect(setlist.spotifyPlaylist).toStrictEqual({
      id: 'playlist-1',
      accountId: 'account-1',
      exportedAt: new Date(NOW + 60_000).toISOString(),
    });
    expect([...band.spotify.playlists.values()]).toStrictEqual([
      { name: 'New name', isPublic: true, uris: ['spotify:track:two', 'spotify:track:one'] },
    ]);
  });

  it.each(['', '   '])('names the playlist as the app shows a setlist named "%s"', async (name) => {
    await connect();
    const band = await openBand();
    const setlistId = await storeSetlistOfTracks('one');
    await testDatabase().update(setlistTable).set({ name }).where(eq(setlistTable.id, setlistId));

    await band.readExport(setlistId);

    expect([...band.spotify.playlists.values()]).toMatchObject([{ name: UNTITLED_NAME }]);
  });

  it('sends more than 100 songs in order, by chunks', async () => {
    await connect();
    const band = await openBand();
    const trackIds = Array.from({ length: 201 }, (_, index) => `t${String(index)}`);
    await band.readExport(await storeSetlistOfTracks(...trackIds));
    expect(band.spotify.playlists.get('playlist-1')?.uris).toStrictEqual(
      trackIds.map((trackId) => `spotify:track:${trackId}`),
    );
    expect(band.spotify.calls.slice(-3)).toStrictEqual([
      'PUT /v1/playlists/playlist-1/items',
      'POST /v1/playlists/playlist-1/items',
      'POST /v1/playlists/playlist-1/items',
    ]);
  });

  it('asks about the songs never asked, leaves out the ones Spotify lacks, and answers the dates', async () => {
    await connect();
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const band = await openBand({
      search: (isrc) => (isrc === 'USQX91300108' ? answerTracks('lucky') : answerTracks()),
    });
    const links = JSON.stringify([
      { url: 'https://open.spotify.com/intl-fr/track/pasted1?si=x', provider: 'spotify' },
    ]);
    const [found = '', absent = '', withoutIsrc = '', pasted = ''] = await storeSongs(
      { isrcs: JSON.stringify(['USQX91300108']) },
      { isrcs: JSON.stringify(['USQX91300109']) },
      {},
      { links },
    );
    const setlistId = await storeSetlist([absent, pasted, withoutIsrc, found]);

    const answer = await band.readExport(setlistId);

    expect(band.spotify.playlists.get('playlist-1')?.uris).toStrictEqual([
      'spotify:track:pasted1',
      'spotify:track:lucky',
    ]);
    const spotifyCheckedAt = new Date(NOW).toISOString();
    expect(answer.songs).toHaveLength(2);
    expect(answer.songs).toEqual(
      expect.arrayContaining([
        { id: found, spotifyTrackId: 'lucky', spotifyCheckedAt, sourceTracks: [] },
        { id: absent, spotifyTrackId: null, spotifyCheckedAt, sourceTracks: [] },
      ]),
    );
    const lines = write.mock.calls.map(([line]) => String(line));
    const said = lines.find((line) => line.includes('spotify_playlist.action')) ?? '{}';
    const exportEvent: unknown = JSON.parse(said);
    expect(exportEvent).toMatchObject({
      'setlist.id': setlistId,
      'spotify_connection.status': 'connected',
      'spotify_playlist.action': 'created',
      'spotify_playlist.track_count': 2,
      'spotify_playlist.missing_count': 2,
      'spotify_lookup.asked': 2,
      'spotify_lookup.found': 1,
      'spotify_lookup.absent': 1,
    });
    const everything = [...lines, JSON.stringify(answer)].join('\n');
    for (const secret of ['refresh-of-account-1', 'access-refreshed', 'client-secret-1']) {
      expect(everything).not.toContain(secret);
    }
    for (const name of [PLAYLIST_NAME, 'Hugo B.']) expect(lines.join('\n')).not.toContain(name);
  });

  it('sends the source tracks of each song in order, in the place of the song', async () => {
    await connect();
    const band = await openBand({ search: (isrc) => answerTracks(`track-of-${isrc}`) });
    const songIds = await storeSongs(
      sourcedBy('FRX201500003', 'FRX201500001', 'FRX201500002'),
      sourcedBy('AUAP09000014'),
    );

    await band.readExport(await storeSetlist(songIds));

    expect(band.spotify.playlists.get('playlist-1')?.uris).toStrictEqual([
      'spotify:track:track-of-FRX201500003',
      'spotify:track:track-of-FRX201500001',
      'spotify:track:track-of-FRX201500002',
      'spotify:track:track-of-AUAP09000014',
    ]);
  });

  it('leaves out and counts only the source track Spotify lacks, and answers each date', async () => {
    await connect();
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const band = await openBand({
      search: (isrc) => (isrc === 'FRX201500002' ? answerTracks() : answerTracks(isrc)),
    });
    const [mashup = ''] = await storeSongs(
      sourcedBy('FRX201500001', 'FRX201500002', 'FRX201500003'),
    );

    const answer = await band.readExport(await storeSetlist([mashup]));

    expect(band.spotify.playlists.get('playlist-1')?.uris).toStrictEqual([
      'spotify:track:FRX201500001',
      'spotify:track:FRX201500003',
    ]);
    const spotifyCheckedAt = new Date(NOW).toISOString();
    expect(answer.songs).toStrictEqual([
      {
        id: mashup,
        spotifyTrackId: null,
        spotifyCheckedAt: null,
        sourceTracks: [
          { deezerTrackId: 'deezer-of-FRX201500001', spotifyTrackId: 'FRX201500001' },
          { deezerTrackId: 'deezer-of-FRX201500002', spotifyTrackId: null },
          { deezerTrackId: 'deezer-of-FRX201500003', spotifyTrackId: 'FRX201500003' },
        ].map((track) => ({ ...track, spotifyCheckedAt })),
      },
    ]);
    const lines = write.mock.calls.map(([line]) => String(line));
    const said = lines.find((line) => line.includes('spotify_playlist.action')) ?? '{}';
    expect(JSON.parse(said)).toMatchObject({
      'spotify_playlist.track_count': 2,
      'spotify_playlist.missing_count': 1,
      'spotify_lookup.asked': 3,
      'spotify_lookup.found': 2,
      'spotify_lookup.absent': 1,
    });
  });

  it('refuses while a source track of the setlist gets no answer', async () => {
    await connect();
    const band = await openBand({ search: answerTooManyRequests });
    const setlistId = await storeSetlist(await storeSongs(sourcedBy('AUAP09000014')));
    await expectRefusal(await band.exportSetlist(setlistId), 502, 'spotify-refused');
    expect(band.reportFailure.mock.calls).toStrictEqual([
      [{ name: 'spotify-refused', tags: { step: 'lookup' } }],
    ]);
  });

  it('creates one playlist when two members export the setlist at the same moment', async () => {
    await connect();
    const gate = new EventEmitter();
    const opening = once(gate, 'open');
    const band = await openBand({
      refusePlaylistCall: async () => {
        await opening;
        return null;
      },
    });
    const setlistId = await storeSetlistOfTracks('one');
    const exports = [band.exportSetlist(setlistId), band.exportSetlist(setlistId)];

    await expectRefusal(await Promise.race(exports), 409, 'export-in-progress');
    gate.emit('open');

    const statuses = (await Promise.all(exports)).map((answer) => answer.status);
    expect(statuses.toSorted((left, right) => left - right)).toStrictEqual([200, 409]);
    expect(band.spotify.playlists.size).toBe(1);
    expect(band.reportFailure).not.toHaveBeenCalled();
  });

  it('holds a claim for the life of a request, and no longer', async () => {
    await connect();
    const band = await openBand();
    const setlistId = await storeSetlistOfTracks('one');
    await testDatabase()
      .update(setlistTable)
      .set({ spotifyPlaylistClaimedAt: new Date(NOW) });
    band.clock.now = NOW + CLAIM_LIFETIME;
    await expectRefusal(await band.exportSetlist(setlistId), 409, 'export-in-progress');
    band.clock.now = NOW + CLAIM_LIFETIME + 1;
    const { setlist } = await band.readExport(setlistId);
    expect(setlist.spotifyPlaylist.id).toBe('playlist-1');
  });

  it('creates a new playlist in the same request when Spotify no longer has the old one', async () => {
    await connect();
    const band = await openBand();
    const setlistId = await storeSetlistOfTracks('one');
    await band.readExport(setlistId);
    band.spotify.playlists.clear();
    const { setlist } = await band.readExport(setlistId);
    expect(setlist.spotifyPlaylist.id).toBe('playlist-2');
    expect([...band.spotify.playlists.keys()]).toStrictEqual(['playlist-2']);
  });

  it('finds its playlist again when the first account is connected back', async () => {
    await connect();
    const band = await openBand();
    const setlistId = await storeSetlistOfTracks('one');
    await band.readExport(setlistId);
    await connect('account-2');
    await connect('account-1');
    await testDatabase()
      .update(setlistTable)
      .set({ name: 'New name' })
      .where(eq(setlistTable.id, setlistId));

    const { setlist } = await band.readExport(setlistId);
    expect(setlist.spotifyPlaylist.id).toBe('playlist-1');
    expect(band.spotify.playlists.size).toBe(1);
  });

  it('creates a playlist in another connected account, and leaves the first untouched', async () => {
    await connect();
    const band = await openBand();
    const setlistId = await storeSetlistOfTracks('one');
    await band.readExport(setlistId);
    await testDatabase()
      .update(setlistTable)
      .set({ name: 'Second' })
      .where(eq(setlistTable.id, setlistId));
    await connect('account-2');
    const { setlist } = await band.readExport(setlistId);
    expect(setlist.spotifyPlaylist).toMatchObject({ id: 'playlist-2', accountId: 'account-2' });
    expect(band.spotify.playlists.get('playlist-1')).toMatchObject({ name: PLAYLIST_NAME });
  });

  it('refuses a setlist nobody stored before it calls Spotify', async () => {
    await connect();
    const band = await openBand();
    const answer = await band.exportSetlist('00000000-0000-4000-8000-000000000000');
    await expectRefusal(answer, 404, 'setlist-not-found');
    expect(band.spotify.calls).toStrictEqual([]);
  });

  it('refuses with no connection and with an expired one, and reports neither', async () => {
    const band = await openBand({
      refresh: () => Response.json({ error: 'invalid_grant' }, { status: 400 }),
    });
    const setlistId = await storeSetlistOfTracks('one');
    await expectRefusal(await band.exportSetlist(setlistId), 409, 'spotify-not-connected');
    await connect();
    await expectRefusal(await band.exportSetlist(setlistId), 409, 'spotify-connection-expired');
    expect(band.reportFailure).not.toHaveBeenCalled();
  });

  it('creates no empty playlist when no song of the setlist is on Spotify', async () => {
    await connect();
    const band = await openBand();
    const absentOnly = await storeSetlist(await storeSongs(ABSENT, {}));
    await expectRefusal(await band.exportSetlist(absentOnly), 409, 'no-song-on-spotify');
    const empty = await storeSetlist([]);
    await expectRefusal(await band.exportSetlist(empty), 409, 'no-song-on-spotify');
    expect(band.spotify.playlists.size).toBe(0);
    expect(await readStoredPlaylist(absentOnly)).toStrictEqual(NO_PLAYLIST);
  });

  it('refuses and reports once when the connection or a song of the setlist gets no answer', async () => {
    await connect();
    const setlistId = await storeSetlist(
      await storeSongs({ isrcs: JSON.stringify(['USQX91300108']) }),
    );
    const unrefreshed = await openBand({ refresh: answerTooManyRequests });
    await expectRefusal(await unrefreshed.exportSetlist(setlistId), 502, 'spotify-refused');
    expect(unrefreshed.reportFailure.mock.calls).toStrictEqual([
      [{ name: 'spotify-refused', tags: { step: 'connection' } }],
    ]);
    await truncateAllTables(testDatabase());
    await connect();
    const unanswered = await openBand({ search: answerTooManyRequests });
    const asked = await storeSetlist(await storeSongs({ isrcs: JSON.stringify(['USQX91300108']) }));
    await expectRefusal(await unanswered.exportSetlist(asked), 502, 'spotify-refused');
    expect(unanswered.reportFailure.mock.calls).toStrictEqual([
      [{ name: 'spotify-refused', tags: { step: 'lookup' } }],
    ]);
    expect(unanswered.spotify.playlists.size).toBe(0);
  });

  it('exports while a song outside the setlist gets no answer', async () => {
    await connect();
    const band = await openBand({ search: answerTooManyRequests });
    await storeSongs({ isrcs: JSON.stringify(['USQX91300108']) });
    const { setlist } = await band.readExport(await storeSetlistOfTracks('one'));
    expect(setlist.spotifyPlaylist.id).toBe('playlist-1');
  });

  it.each(['POST /v1/me/playlists', 'PUT /v1/playlists/playlist-1/items'])(
    'keeps nothing when Spotify refuses %s, and exports at the next tap',
    async (refusedCall) => {
      await connect();
      const spotifyState = { isRefusing: true };
      const band = await openBand({
        refusePlaylistCall: ({ method, pathname }) =>
          spotifyState.isRefusing && `${method} ${pathname}` === refusedCall
            ? Response.json({}, { status: 500 })
            : null,
      });
      const setlistId = await storeSetlistOfTracks('one');
      await expectRefusal(await band.exportSetlist(setlistId), 502, 'spotify-refused');
      expect(await readStoredPlaylist(setlistId)).toStrictEqual(NO_PLAYLIST);
      expect(band.reportFailure.mock.calls).toStrictEqual([
        [{ name: 'spotify-refused', tags: { step: 'playlist' } }],
      ]);
      spotifyState.isRefusing = false;
      await band.readExport(setlistId);
    },
  );

  it.each(['PUT /v1/playlists/playlist-1', 'PUT /v1/playlists/playlist-1/items'])(
    'keeps the date of the last export when an update is refused at %s',
    async (refusedCall) => {
      await connect();
      const spotifyState = { isRefusing: false };
      const band = await openBand({
        refusePlaylistCall: ({ method, pathname }) =>
          spotifyState.isRefusing && `${method} ${pathname}` === refusedCall
            ? Response.json({}, { status: 403 })
            : null,
      });
      const setlistId = await storeSetlistOfTracks('one');
      await band.readExport(setlistId);
      const before = await readStoredPlaylist(setlistId);
      spotifyState.isRefusing = true;
      band.clock.now = NOW + 60_000;
      await expectRefusal(await band.exportSetlist(setlistId), 502, 'spotify-refused');
      expect(await readStoredPlaylist(setlistId)).toStrictEqual(before);
    },
  );

  it('answers not found when the setlist is deleted during the export', async () => {
    await connect();
    const band = await openBand({
      refusePlaylistCall: async () => {
        await testDatabase().delete(setlistTable);
        return null;
      },
    });
    const setlistId = await storeSetlistOfTracks('one');
    await expectRefusal(await band.exportSetlist(setlistId), 404, 'setlist-not-found');
    expect(band.reportFailure).not.toHaveBeenCalled();
  });

  it('runs on the real clock and reports to Sentry when no option is given', async () => {
    await saveConnection({
      accountId: 'account-1',
      accountName: null,
      refreshToken: 'refresh-1',
      authorizedAt: new Date(),
    });
    const report = vi.spyOn(errorReporting, 'reportTaggedFailure').mockReturnValue();
    const { cookieHeader } = await buildAuthenticatedApp();
    const { options } = buildFakeSpotify({
      refusePlaylistCall: () => Response.json({}, { status: 500 }),
    });
    const setlistId = await storeSetlistOfTracks('one');
    const answer = await jsonRequest(
      createApp({ spotify: options }),
      `/api/setlists/${setlistId}/spotify-playlist`,
      { method: 'PUT', cookieHeader, body: { name: PLAYLIST_NAME } },
    );
    await expectRefusal(answer, 502, 'spotify-refused');
    expect(report).toHaveBeenCalledOnce();
  });
});
