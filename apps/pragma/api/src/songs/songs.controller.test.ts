import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { buildAuthenticatedApp, jsonRequest, readJson } from '../../../test/auth-utils';
import {
  abortCommitsWritingTable,
  type LockHold,
  runSecondWhileFirstWaitsOnHold,
  testDatabase,
  truncateAllTables,
} from '../../../test/database-utils';
import {
  compositionEnvelope,
  createComposition,
  createInspiration,
  createLane,
  placeClip,
  readSketch,
  sendJson,
} from '../../../test/sketch-utils';
import { CHORDPRO_TEXT_MAX_LENGTH, SONG_CHARTS_MAX } from '@domain/input-limits.core';
import { setlistEntryTable } from '../setlists/setlists.schema';
import DEEZER_FIXTURE from './__fixtures__/deezer-sample.json';
import { songCreateInputSchema, songTable } from './songs.schema';
import { insertSongWithoutNotice, patchSong } from './songs.service';
import type { SpotifyLookupOptions } from './spotify.adapter';

const chartAssignmentShape = {
  instrumentIds: z.array(z.guid()),
  label: z.string().nullable(),
};
const songSchema = z.object({
  id: z.guid(),
  title: z.string(),
  artist: z.string(),
  status: z.string(),
  links: z.unknown(),
  charts: z.array(
    z.union([
      z.object({ kind: z.literal('chordpro'), text: z.string() }).extend(chartAssignmentShape),
      z.object({ kind: z.literal('pdf'), s3Key: z.string() }).extend(chartAssignmentShape),
      z.object({ kind: z.literal('image'), s3Key: z.string() }).extend(chartAssignmentShape),
    ]),
  ),
  tonalityStart: z.string().nullable(),
  tonalityEnd: z.string().nullable(),
  defaultLineup: z.unknown(),
  baseEnergy: z.number().nullable(),
  deezerTrackId: z.string().nullable(),
  album: z.string().nullable(),
  durationSeconds: z.number().nullable(),
  isrcs: z.array(z.string()),
  tags: z.array(z.string()),
  createdAt: z.string(),
});
const singleEnvelope = z.object({ song: songSchema });
const notesEnvelope = z.object({
  song: z.object({ structureNotes: z.string(), gimmickNotes: z.string(), notes: z.string() }),
});
const spotifyCheckEnvelope = z.object({
  song: z.object({ spotifyCheckedAt: z.string().nullable() }),
});
const setlistEnvelope = z.object({ setlist: z.object({ id: z.guid() }) });
const listEnvelope = z.object({ songs: z.array(songSchema) });

const masteryOverrideSchema = z.object({
  memberId: z.guid(),
  instrumentId: z.guid(),
  songId: z.guid(),
  score: z.number(),
});
const overridesEnvelope = z.object({ overrides: z.array(masteryOverrideSchema) });
const deezerTrackTakenEnvelope = z.object({
  error: z.literal('deezer-track-taken'),
  songId: z.guid(),
  songTitle: z.string(),
});

function chordProChartForEveryInstrument(text: string): unknown {
  return { kind: 'chordpro', text, instrumentIds: [], label: null };
}

const HELD_DEEZER_TRACK_ID = '67238735';
const OTHER_DEEZER_TRACK_ID = '3135556';
const CONFLICT = 409;
const ISRC = 'USQX91300108';
const RESOLVED_SPOTIFY_TRACK_ID = '2Foc5Q5nqNiosCNqttzHof';
const NAMED_SPOTIFY_TRACK_ID = '5CMjjywI0eZMixPeqNd75R';

const CHECKED_EARLIER = new Date('2026-12-25T10:00:00.000Z');
const CHECKED_NOW = new Date('2026-12-26T10:00:00.000Z');
const SERVER_ERROR = 500;

function spotifyAnswering(searchBody: unknown, status = 200): SpotifyLookupOptions {
  return {
    now: () => CHECKED_NOW.getTime(),
    state: { token: null, credentials: { clientId: 'client', clientSecret: 'secret' } },
    fetcher: (url: string) =>
      Promise.resolve(
        url.startsWith('https://accounts.spotify.com')
          ? Response.json({ access_token: 'token', expires_in: 3_600 })
          : Response.json(searchBody, { status }),
      ),
  };
}

async function insertCheckedSong(spotifyTrackId: string | null): Promise<string> {
  const [row] = await testDatabase()
    .insert(songTable)
    .values({
      title: 'Get Lucky',
      status: 'idea',
      deezerTrackId: HELD_DEEZER_TRACK_ID,
      isrcs: JSON.stringify([ISRC]),
      spotifyTrackId,
      spotifyCheckedAt: CHECKED_EARLIER,
    })
    .returning({ id: songTable.id });
  return row?.id ?? '';
}

async function readStoredSpotifyAnswer(songId: string) {
  const [row] = await testDatabase()
    .select({ track: songTable.spotifyTrackId, checkedAt: songTable.spotifyCheckedAt })
    .from(songTable)
    .where(eq(songTable.id, songId));
  return row;
}

async function readStoredCharts() {
  return await testDatabase()
    .select({ chart: songTable.chart, charts: songTable.charts })
    .from(songTable);
}

// @FollowsBlueprint test-back-e2e
describe('songs controller (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables(testDatabase());
  });

  it('rejects every verb without a session cookie', async () => {
    const { app } = await buildAuthenticatedApp();
    const list = await jsonRequest(app, '/api/songs');
    expect(list.status).toBe(401);
  });

  it('creates, reads, updates and deletes a song', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const create = await jsonRequest(app, '/api/songs', {
      method: 'POST',
      body: {
        title: 'Happy',
        artist: 'Pharrell Williams',
        status: 'concert_ready',
        tonalityStart: 'F',
        tonalityEnd: 'F',
        baseEnergy: 8,
      },
      cookieHeader,
    });
    expect(create.status).toBe(201);
    const created = await readJson(create, singleEnvelope);
    expect(created.song.title).toBe('Happy');

    const get = await jsonRequest(app, `/api/songs/${created.song.id}`, { cookieHeader });
    const fetched = await readJson(get, singleEnvelope);
    expect(fetched.song.artist).toBe('Pharrell Williams');

    const list = await jsonRequest(app, '/api/songs', { cookieHeader });
    const listed = await readJson(list, listEnvelope);
    expect(listed.songs).toHaveLength(1);

    const update = await jsonRequest(app, `/api/songs/${created.song.id}`, {
      method: 'PUT',
      body: { status: 'rehearsed' },
      cookieHeader,
    });
    expect(update.status).toBe(200);
    const updated = await readJson(update, singleEnvelope);
    expect(updated.song.status).toBe('rehearsed');

    const remove = await jsonRequest(app, `/api/songs/${created.song.id}`, {
      method: 'DELETE',
      cookieHeader,
    });
    expect(remove.status).toBe(200);

    const afterDelete = await jsonRequest(app, '/api/songs', { cookieHeader });
    const remaining = await readJson(afterDelete, listEnvelope);
    expect(remaining.songs).toHaveLength(0);
  });

  it('persists each of the three chord-chart variants with its instruments and label', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const guitarId = crypto.randomUUID();
    const pianoId = crypto.randomUUID();
    const charts = [
      { kind: 'chordpro', text: '[C]Hello', instrumentIds: [], label: null },
      { kind: 'pdf', s3Key: 'chord-charts/abc.pdf', instrumentIds: [guitarId], label: 'Solo' },
      {
        kind: 'image',
        s3Key: 'chord-charts/def.png',
        instrumentIds: [guitarId, pianoId],
        label: null,
      },
    ];
    const create = await jsonRequest(app, '/api/songs', {
      method: 'POST',
      body: { title: 'A', status: 'idea', charts },
      cookieHeader,
    });
    expect(create.status).toBe(201);
    const created = await readJson(create, singleEnvelope);
    expect(created.song.charts).toEqual(charts);

    const reread = await jsonRequest(app, `/api/songs/${created.song.id}`, { cookieHeader });
    expect((await readJson(reread, singleEnvelope)).song.charts).toEqual(charts);

    const reordered = await jsonRequest(app, `/api/songs/${created.song.id}`, {
      method: 'PUT',
      body: { charts: charts.toReversed() },
      cookieHeader,
    });
    expect((await readJson(reordered, singleEnvelope)).song.charts).toEqual(charts.toReversed());
  });

  it('lists the catalogue newest first', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const createdAt = ['2026-01-02T00:00:00Z', '2026-03-04T00:00:00Z', '2026-02-03T00:00:00Z'];
    for (const [index, title] of ['Oldest', 'Newest', 'Middle'].entries()) {
      const created = await readJson(
        await jsonRequest(app, '/api/songs', {
          method: 'POST',
          body: { title, status: 'idea' },
          cookieHeader,
        }),
        singleEnvelope,
      );
      await testDatabase()
        .update(songTable)
        .set({ createdAt: new Date(createdAt[index] ?? '') })
        .where(eq(songTable.id, created.song.id));
    }

    const listed = await readJson(
      await jsonRequest(app, '/api/songs', { cookieHeader }),
      listEnvelope,
    );

    expect(listed.songs.map((song) => song.title)).toEqual(['Newest', 'Middle', 'Oldest']);
  });

  it('reads a note never written as empty', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const [row] = await testDatabase()
      .insert(songTable)
      .values({ title: 'Legacy', status: 'idea' })
      .returning({ id: songTable.id });

    const read = await jsonRequest(app, `/api/songs/${row?.id ?? ''}`, { cookieHeader });

    expect(await readJson(read, notesEnvelope)).toEqual({
      song: { structureNotes: '', gimmickNotes: '', notes: '' },
    });
  });

  it('stores the chart list on every create, even an empty one, and never the old single chart', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const created = await readJson(
      await jsonRequest(app, '/api/songs', {
        method: 'POST',
        body: { title: 'No chart yet', status: 'idea' },
        cookieHeader,
      }),
      singleEnvelope,
    );
    const afterCreate = await readStoredCharts();
    await jsonRequest(app, `/api/songs/${created.song.id}`, {
      method: 'PUT',
      body: { charts: [chordProChartForEveryInstrument('[G]New')] },
      cookieHeader,
    });

    expect(afterCreate).toEqual([{ chart: null, charts: '[]' }]);
    expect(await readStoredCharts()).toEqual([
      {
        chart: null,
        charts: JSON.stringify([chordProChartForEveryInstrument('[G]New')]),
      },
    ]);
  });

  it('fills the Spotify track from the ISRC when a save names none, and keeps one it names', async () => {
    const spotify = spotifyAnswering({ tracks: { items: [{ id: RESOLVED_SPOTIFY_TRACK_ID }] } });

    const resolved = await insertSongWithoutNotice(
      songCreateInputSchema.parse({ title: 'Get Lucky', status: 'idea', isrcs: [ISRC] }),
      spotify,
    );
    const named = await insertSongWithoutNotice(
      songCreateInputSchema.parse({
        title: 'Lose Yourself to Dance',
        status: 'idea',
        isrcs: [ISRC],
        spotifyTrackId: NAMED_SPOTIFY_TRACK_ID,
      }),
      spotify,
    );

    expect(resolved.kind === 'ok' && resolved.song.spotifyTrackId).toBe(RESOLVED_SPOTIFY_TRACK_ID);
    expect(named.kind === 'ok' && named.song.spotifyTrackId).toBe(NAMED_SPOTIFY_TRACK_ID);
    expect(resolved.kind === 'ok' && resolved.song.spotifyCheckedAt).toStrictEqual(CHECKED_NOW);
    expect(named.kind === 'ok' && named.song.spotifyCheckedAt).toBeNull();
  });

  it('dates a song Spotify lacks, and leaves undated a song Spotify did not answer about', async () => {
    const input = songCreateInputSchema.parse({ title: 'Love', status: 'idea', isrcs: [ISRC] });

    const absent = await insertSongWithoutNotice(
      input,
      spotifyAnswering({ tracks: { items: [] } }),
    );
    const unanswered = await insertSongWithoutNotice(input, spotifyAnswering({}, SERVER_ERROR));

    expect(absent.kind === 'ok' && absent.song).toMatchObject({
      spotifyTrackId: null,
      spotifyCheckedAt: CHECKED_NOW,
    });
    expect(unanswered.kind === 'ok' && unanswered.song).toMatchObject({
      spotifyTrackId: null,
      spotifyCheckedAt: null,
    });
  });

  it('dates the new answer when a save changes the Deezer track and Spotify lacks the new one', async () => {
    const { memberId } = await buildAuthenticatedApp();
    const songId = await insertCheckedSong(NAMED_SPOTIFY_TRACK_ID);

    await patchSong(
      songId,
      { deezerTrackId: OTHER_DEEZER_TRACK_ID, isrcs: ['USQX91300109'] },
      { memberId, now: CHECKED_NOW },
      spotifyAnswering({ tracks: { items: [] } }),
    );

    expect(await readStoredSpotifyAnswer(songId)).toEqual({ track: null, checkedAt: CHECKED_NOW });
  });

  it('keeps the date of an answer through a save that Spotify does not answer', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const songId = await insertCheckedSong(null);

    await jsonRequest(app, `/api/songs/${songId}`, {
      method: 'PUT',
      body: { deezerTrackId: HELD_DEEZER_TRACK_ID, isrcs: [ISRC], spotifyTrackId: null },
      cookieHeader,
    });

    expect(await readStoredSpotifyAnswer(songId)).toEqual({
      track: null,
      checkedAt: CHECKED_EARLIER,
    });
  });

  it.each([
    ['changes the Deezer track', { deezerTrackId: OTHER_DEEZER_TRACK_ID }, null],
    ['changes the ISRC', { isrcs: ['USQX91300109'] }, null],
    ['empties the Spotify track', { spotifyTrackId: null }, NAMED_SPOTIFY_TRACK_ID],
  ])(
    'clears the date of the old answer when a save %s and Spotify gives no new answer',
    async (_change, body, storedTrackId) => {
      const { app, cookieHeader } = await buildAuthenticatedApp();
      const songId = await insertCheckedSong(storedTrackId);

      await jsonRequest(app, `/api/songs/${songId}`, { method: 'PUT', body, cookieHeader });

      expect(await readStoredSpotifyAnswer(songId)).toEqual({ track: null, checkedAt: null });
    },
  );

  it('shows when Spotify last answered about a song, and nothing for a song never asked', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const created = await readJson(
      await jsonRequest(app, '/api/songs', {
        method: 'POST',
        body: { title: 'Disparate Youth', status: 'idea' },
        cookieHeader,
      }),
      singleEnvelope,
    );
    const readCheckDate = async () =>
      (
        await readJson(
          await jsonRequest(app, `/api/songs/${created.song.id}`, { cookieHeader }),
          spotifyCheckEnvelope,
        )
      ).song.spotifyCheckedAt;
    expect(await readCheckDate()).toBeNull();

    const checkedAt = new Date('2026-12-26T10:00:00.000Z');
    await testDatabase()
      .update(songTable)
      .set({ spotifyCheckedAt: checkedAt })
      .where(eq(songTable.id, created.song.id));

    expect(await readCheckDate()).toBe(checkedAt.toISOString());
  });

  it('drops the Spotify track of the old Deezer track when a save changes the Deezer track and names none', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const created = await readJson(
      await jsonRequest(app, '/api/songs', {
        method: 'POST',
        body: {
          title: 'Get Lucky',
          status: 'idea',
          deezerTrackId: '67238735',
          spotifyTrackId: NAMED_SPOTIFY_TRACK_ID,
        },
        cookieHeader,
      }),
      singleEnvelope,
    );
    const readStoredTracks = async () =>
      await testDatabase()
        .select({ deezer: songTable.deezerTrackId, spotify: songTable.spotifyTrackId })
        .from(songTable)
        .where(eq(songTable.id, created.song.id));

    await jsonRequest(app, `/api/songs/${created.song.id}`, {
      method: 'PUT',
      body: { deezerTrackId: '67238735', title: 'Get Lucky (radio edit)' },
      cookieHeader,
    });
    expect(await readStoredTracks()).toEqual([
      { deezer: '67238735', spotify: NAMED_SPOTIFY_TRACK_ID },
    ]);

    await jsonRequest(app, `/api/songs/${created.song.id}`, {
      method: 'PUT',
      body: { deezerTrackId: '3135556' },
      cookieHeader,
    });
    expect(await readStoredTracks()).toEqual([{ deezer: '3135556', spotify: null }]);
  });

  it('never pairs the old Deezer track with the Spotify track of the new one when two saves race', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const created = await readJson(
      await jsonRequest(app, '/api/songs', {
        method: 'POST',
        body: {
          title: 'Get Lucky',
          status: 'idea',
          deezerTrackId: '67238735',
          spotifyTrackId: NAMED_SPOTIFY_TRACK_ID,
        },
        cookieHeader,
      }),
      singleEnvelope,
    );
    await testDatabase()
      .update(songTable)
      .set({ spotifyCheckedAt: CHECKED_EARLIER })
      .where(eq(songTable.id, created.song.id));
    const holdSongRow: LockHold = async (transaction) =>
      await transaction
        .select({ id: songTable.id })
        .from(songTable)
        .where(eq(songTable.id, created.song.id))
        .for('update');
    const spotifyTrackOfNewDeezerTrack = '2Foc5Q5nqNiosCNqttzHof';

    await runSecondWhileFirstWaitsOnHold(
      holdSongRow,
      async () =>
        await jsonRequest(app, `/api/songs/${created.song.id}`, {
          method: 'PUT',
          body: { deezerTrackId: '3135556', spotifyTrackId: spotifyTrackOfNewDeezerTrack },
          cookieHeader,
        }),
      async () =>
        await jsonRequest(app, `/api/songs/${created.song.id}`, {
          method: 'PUT',
          body: { deezerTrackId: '67238735' },
          cookieHeader,
        }),
    );

    const stored = await testDatabase()
      .select({ deezer: songTable.deezerTrackId, spotify: songTable.spotifyTrackId })
      .from(songTable)
      .where(eq(songTable.id, created.song.id));
    expect(stored).not.toContainEqual({
      deezer: '67238735',
      spotify: spotifyTrackOfNewDeezerTrack,
    });
    expect(stored).toHaveLength(1);
    expect((await readStoredSpotifyAnswer(created.song.id))?.checkedAt).toBeNull();
  });

  it('deletes the setlist entries naming a deleted song, and keeps the setlist', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const songId = (
      await readJson(
        await jsonRequest(app, '/api/songs', {
          method: 'POST',
          body: { title: 'Happy', status: 'idea' },
          cookieHeader,
        }),
        singleEnvelope,
      )
    ).song.id;
    const setlistId = (
      await readJson(
        await jsonRequest(app, '/api/setlists', {
          method: 'POST',
          body: { name: 'Summer' },
          cookieHeader,
        }),
        setlistEnvelope,
      )
    ).setlist.id;
    await jsonRequest(app, `/api/setlists/${setlistId}/entries`, {
      method: 'POST',
      body: { songId },
      cookieHeader,
    });

    await jsonRequest(app, `/api/songs/${songId}`, { method: 'DELETE', cookieHeader });

    expect(await testDatabase().select().from(setlistEntryTable)).toEqual([]);
    expect((await jsonRequest(app, `/api/setlists/${setlistId}`, { cookieHeader })).status).toBe(
      200,
    );
  });

  it('reads a row holding only the old chart as one chart for every instrument', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const [legacyRow] = await testDatabase()
      .insert(songTable)
      .values({
        title: 'Legacy',
        status: 'idea',
        chart: JSON.stringify({ kind: 'chordpro', text: '[G]Old' }),
      })
      .returning({ id: songTable.id });
    const songId = legacyRow?.id ?? '';
    const lifted = [{ kind: 'chordpro', text: '[G]Old', instrumentIds: [], label: null }];

    const read = await jsonRequest(app, `/api/songs/${songId}`, { cookieHeader });
    expect((await readJson(read, singleEnvelope)).song.charts).toEqual(lifted);

    const lineupSaved = await jsonRequest(app, `/api/songs/${songId}`, {
      method: 'PUT',
      body: { defaultLineup: {} },
      cookieHeader,
    });
    expect(lineupSaved.status).toBe(200);
    expect((await readJson(lineupSaved, singleEnvelope)).song.charts).toEqual(lifted);

    const emptied = await jsonRequest(app, `/api/songs/${songId}`, {
      method: 'PUT',
      body: { charts: [] },
      cookieHeader,
    });
    expect((await readJson(emptied, singleEnvelope)).song.charts).toEqual([]);
  });

  it('refuses a seventh chart and a list over the byte budget', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const seven = await jsonRequest(app, '/api/songs', {
      method: 'POST',
      body: {
        title: 'Seven',
        status: 'idea',
        charts: Array.from({ length: SONG_CHARTS_MAX + 1 }, () =>
          chordProChartForEveryInstrument('[C]'),
        ),
      },
      cookieHeader,
    });
    expect(seven.status).toBe(400);

    const threeByteText = '€'.repeat(CHORDPRO_TEXT_MAX_LENGTH);
    const overBudget = await jsonRequest(app, '/api/songs', {
      method: 'POST',
      body: {
        title: 'Heavy',
        status: 'idea',
        charts: Array.from({ length: SONG_CHARTS_MAX }, () =>
          chordProChartForEveryInstrument(threeByteText),
        ),
      },
      cookieHeader,
    });
    expect(overBudget.status).toBe(400);
  });

  it('cascades the mastery overrides on song delete', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const memberResponse = await jsonRequest(app, '/api/members', {
      method: 'POST',
      body: { firstName: 'Hugo', color: '#abc' },
      cookieHeader,
    });
    const memberId = (
      await readJson(memberResponse, z.object({ member: z.object({ id: z.guid() }) }))
    ).member.id;
    const instrumentResponse = await jsonRequest(app, '/api/instruments', {
      method: 'POST',
      body: { name: 'Voice', family: 'vocal' },
      cookieHeader,
    });
    const instrumentId = (
      await readJson(instrumentResponse, z.object({ instrument: z.object({ id: z.guid() }) }))
    ).instrument.id;
    const songResponse = await jsonRequest(app, '/api/songs', {
      method: 'POST',
      body: { title: 'X', status: 'idea' },
      cookieHeader,
    });
    const songId = (await readJson(songResponse, singleEnvelope)).song.id;

    await jsonRequest(app, '/api/mastery/overrides', {
      method: 'PUT',
      body: { memberId, instrumentId, songId, score: 8 },
      cookieHeader,
    });

    const overridesBefore = await readJson(
      await jsonRequest(app, `/api/mastery/overrides/${songId}`, { cookieHeader }),
      overridesEnvelope,
    );
    expect(overridesBefore.overrides).toHaveLength(1);

    await jsonRequest(app, `/api/songs/${songId}`, { method: 'DELETE', cookieHeader });

    const overridesAfter = await readJson(
      await jsonRequest(app, `/api/mastery/overrides/${songId}`, { cookieHeader }),
      overridesEnvelope,
    );
    expect(overridesAfter.overrides).toHaveLength(0);
  });

  describe('external song search via Deezer', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('requires auth', async () => {
      const { app } = await buildAuthenticatedApp();
      const response = await jsonRequest(app, '/api/songs/search?q=happy');
      expect(response.status).toBe(401);
    });

    it('proxies a Deezer lookup and returns the mapped hits', async () => {
      const { app, cookieHeader } = await buildAuthenticatedApp();
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify(DEEZER_FIXTURE), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
      const response = await jsonRequest(app, `/api/songs/search?q=happy-${String(Date.now())}`, {
        cookieHeader,
      });
      expect(response.status).toBe(200);
      const body = await readJson(
        response,
        z.object({
          hits: z.array(
            z.object({
              deezerTrackId: z.string(),
              title: z.string(),
              artist: z.string(),
              album: z.string().nullable(),
              deezerAlbumId: z.string().nullable(),
              durationSeconds: z.number().nullable(),
              durationLabel: z.string().nullable(),
              titleVersion: z.string().nullable(),
              isrcs: z.array(z.string()),
              popularity: z.number(),
              isExplicit: z.boolean(),
            }),
          ),
        }),
      );
      expect(body.hits.length).toBeGreaterThan(0);
      const albumTrack = body.hits.find((entry) => entry.deezerTrackId === '67238735');
      expect(albumTrack).toMatchObject({
        title: 'Get Lucky',
        artist: 'Daft Punk',
        album: 'Random Access Memories',
        deezerAlbumId: '6575789',
        durationLabel: '6:07',
        isrcs: ['USQX91300108'],
      });
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const calledInput = fetchSpy.mock.calls[0]?.[0];
      const calledUrl = calledInput instanceof Request ? calledInput.url : String(calledInput);
      expect(calledUrl).toContain('api.deezer.com/search');
      expect(calledUrl).toContain('limit=25');
    });

    it('rejects an empty query', async () => {
      const { app, cookieHeader } = await buildAuthenticatedApp();
      const response = await jsonRequest(app, '/api/songs/search?q=', { cookieHeader });
      expect(response.status).toBe(400);
    });
  });

  it('refuses a second song naming a Deezer track another song holds, and names the holder', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const createWithHeldTrack = (title: string) =>
      jsonRequest(app, '/api/songs', {
        method: 'POST',
        body: { title, status: 'idea', deezerTrackId: HELD_DEEZER_TRACK_ID },
        cookieHeader,
      });
    const holder = await readJson(await createWithHeldTrack('Get Lucky'), singleEnvelope);

    const refused = await createWithHeldTrack('Get Lucky (again)');

    expect(refused.status).toBe(CONFLICT);
    expect(await readJson(refused, deezerTrackTakenEnvelope)).toEqual({
      error: 'deezer-track-taken',
      songId: holder.song.id,
      songTitle: 'Get Lucky',
    });
    const listed = await readJson(
      await jsonRequest(app, '/api/songs', { cookieHeader }),
      listEnvelope,
    );
    expect(listed.songs.map((song) => song.id)).toEqual([holder.song.id]);
  });

  it('refuses moving a song onto a Deezer track another song holds, and lets a song keep its own', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const create = async (title: string, deezerTrackId: string) =>
      readJson(
        await jsonRequest(app, '/api/songs', {
          method: 'POST',
          body: { title, status: 'idea', deezerTrackId },
          cookieHeader,
        }),
        singleEnvelope,
      );
    const holder = await create('Get Lucky', HELD_DEEZER_TRACK_ID);
    const mover = await create('Around the World', OTHER_DEEZER_TRACK_ID);
    const put = (songId: string, body: Record<string, unknown>) =>
      jsonRequest(app, `/api/songs/${songId}`, { method: 'PUT', body, cookieHeader });

    const refused = await put(mover.song.id, { deezerTrackId: HELD_DEEZER_TRACK_ID });
    const kept = await put(holder.song.id, {
      title: 'Get Lucky (radio edit)',
      deezerTrackId: HELD_DEEZER_TRACK_ID,
    });

    expect(refused.status).toBe(CONFLICT);
    expect(await readJson(refused, deezerTrackTakenEnvelope)).toEqual({
      error: 'deezer-track-taken',
      songId: holder.song.id,
      songTitle: 'Get Lucky',
    });
    expect(kept.status).toBe(200);
    expect((await readJson(kept, singleEnvelope)).song.title).toBe('Get Lucky (radio edit)');
    const unmoved = await readJson(
      await jsonRequest(app, `/api/songs/${mover.song.id}`, { cookieHeader }),
      singleEnvelope,
    );
    expect(unmoved.song.deezerTrackId).toBe(OTHER_DEEZER_TRACK_ID);
  });

  it('answers one create and one refusal when two creates onto one Deezer track race and a commit loses a conflict', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const createWithHeldTrack = (title: string) =>
      jsonRequest(app, '/api/songs', {
        method: 'POST',
        body: { title, status: 'idea', deezerTrackId: HELD_DEEZER_TRACK_ID },
        cookieHeader,
      });
    const removeSimulatedConflict = await abortCommitsWritingTable('song', 1);
    let answers: Response[];
    try {
      answers = await Promise.all([
        createWithHeldTrack('Get Lucky'),
        createWithHeldTrack('Get Lucky (again)'),
      ]);
    } finally {
      await removeSimulatedConflict();
    }

    expect(answers.map((answer) => answer.status).sort((left, right) => left - right)).toEqual([
      201,
      CONFLICT,
    ]);
    const listed = await readJson(
      await jsonRequest(app, '/api/songs', { cookieHeader }),
      listEnvelope,
    );
    expect(listed.songs).toHaveLength(1);
  });

  it('answers one edit and one refusal when two edits onto one Deezer track race and a commit loses a conflict', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const create = async (title: string) =>
      readJson(
        await jsonRequest(app, '/api/songs', {
          method: 'POST',
          body: { title, status: 'idea' },
          cookieHeader,
        }),
        singleEnvelope,
      );
    const first = await create('Get Lucky');
    const second = await create('Around the World');
    const moveOntoHeldTrack = (songId: string) =>
      jsonRequest(app, `/api/songs/${songId}`, {
        method: 'PUT',
        body: { deezerTrackId: HELD_DEEZER_TRACK_ID },
        cookieHeader,
      });
    const removeSimulatedConflict = await abortCommitsWritingTable('song', 1);
    let answers: Response[];
    try {
      answers = await Promise.all([
        moveOntoHeldTrack(first.song.id),
        moveOntoHeldTrack(second.song.id),
      ]);
    } finally {
      await removeSimulatedConflict();
    }

    expect(answers.map((answer) => answer.status).sort((left, right) => left - right)).toEqual([
      200,
      CONFLICT,
    ]);
    const listed = await readJson(
      await jsonRequest(app, '/api/songs', { cookieHeader }),
      listEnvelope,
    );
    expect(listed.songs.filter((song) => song.deezerTrackId === HELD_DEEZER_TRACK_ID)).toHaveLength(
      1,
    );
  });

  it('returns 404 on get / update / delete of a missing id', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const missing = '11111111-1111-1111-1111-111111111111';
    expect((await jsonRequest(app, `/api/songs/${missing}`, { cookieHeader })).status).toBe(404);
    expect(
      (
        await jsonRequest(app, `/api/songs/${missing}`, {
          method: 'PUT',
          body: { title: 'x' },
          cookieHeader,
        })
      ).status,
    ).toBe(404);
    expect(
      (await jsonRequest(app, `/api/songs/${missing}`, { method: 'DELETE', cookieHeader })).status,
    ).toBe(404);
  });

  it('keeps the composition and its sketch when its catalogue song is deleted, and clears the link', async () => {
    const band = await buildAuthenticatedApp();
    const compositionId = await createComposition(band);
    const laneId = await createLane(band, compositionId);
    const inspirationId = await createInspiration(band);
    await placeClip(band, { compositionId, laneId, inspirationId });
    const catalogued = await sendJson(band, 'POST', `/api/compositions/${compositionId}/catalogue`);
    const { songId } = (await readJson(catalogued, compositionEnvelope)).composition;

    const deletion = await sendJson(band, 'DELETE', `/api/songs/${String(songId)}`);

    expect(deletion.status).toBe(200);
    expect(await readSketch(band, compositionId)).toEqual({
      composition: expect.objectContaining({ id: compositionId, songId: null }),
      lanes: [expect.objectContaining({ id: laneId })],
      clips: [expect.objectContaining({ laneId, inspirationId })],
    });
  });
});
