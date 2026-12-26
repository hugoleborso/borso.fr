import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { SOURCE_TRACKS_MAX } from '@domain/source-track.core';
import { buildAuthenticatedApp, jsonRequest, readJson } from '../../../test/auth-utils';
import {
  abortCommitsWritingTable,
  type LockHold,
  runSecondWhileFirstWaitsOnHold,
  runWhileWaitingOnHold,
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

const THUNDERSTRUCK = {
  deezerTrackId: '92719900',
  deezerAlbumId: '9410086',
  title: 'Thunderstruck',
  artist: 'AC/DC',
  durationSeconds: 292,
  isrcs: ['AUAP09000014'],
};
const TOUT_DONNER = {
  deezerTrackId: '2100',
  deezerAlbumId: null,
  title: 'Tout donner',
  artist: 'Maître Gims',
  durationSeconds: 200,
  isrcs: ['FRX201500001'],
};
const GET_LUCKY = {
  ...THUNDERSTRUCK,
  deezerTrackId: '3135556',
  title: 'Get Lucky',
  durationSeconds: 108,
};
const NEVER_ASKED = { spotifyTrackId: null, spotifyCheckedAt: null };
const ANSWERED = {
  spotifyTrackId: RESOLVED_SPOTIFY_TRACK_ID,
  spotifyCheckedAt: CHECKED_EARLIER.toISOString(),
};
const sourcedSongSchema = z.object({
  song: z.object({
    id: z.guid(),
    durationSeconds: z.number().nullable(),
    deezerTrackId: z.string().nullable(),
    deezerAlbumId: z.string().nullable(),
    spotifyTrackId: z.string().nullable(),
    spotifyCheckedAt: z.string().nullable(),
    album: z.string().nullable(),
    isrcs: z.array(z.string()),
    sourceTracks: z.array(z.unknown()),
  }),
});
const NO_OWN_TRACK = {
  deezerTrackId: null,
  deezerAlbumId: null,
  spotifyTrackId: null,
  spotifyCheckedAt: null,
  album: null,
  isrcs: [],
};

async function openSourcedCatalogue() {
  const { app, cookieHeader, memberId } = await buildAuthenticatedApp();
  const post = async (body: Record<string, unknown>) =>
    await jsonRequest(app, '/api/songs', {
      method: 'POST',
      body: { title: 'Mashup', status: 'idea', ...body },
      cookieHeader,
    });
  const put = async (songId: string, body: Record<string, unknown>) =>
    await jsonRequest(app, `/api/songs/${songId}`, { method: 'PUT', body, cookieHeader });
  const readSong = async (songId: string) =>
    (
      await readJson(
        await jsonRequest(app, `/api/songs/${songId}`, { cookieHeader }),
        sourcedSongSchema,
      )
    ).song;
  const createSourced = async (body: Record<string, unknown>) =>
    (await readJson(await post(body), sourcedSongSchema)).song;
  return { memberId, post, put, readSong, createSourced };
}

async function storeSourceTracks(songId: string, sourceTracks: string | null): Promise<void> {
  await testDatabase().update(songTable).set({ sourceTracks }).where(eq(songTable.id, songId));
}

function captureWideEvents(): () => string {
  const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  return () => write.mock.calls.map(([line]) => String(line)).join('');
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

  describe('source tracks', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('stores the source tracks in order, lasting their sum, and reads a song without any as an empty list', async () => {
      const { createSourced, readSong } = await openSourcedCatalogue();

      const mashup = await createSourced({ sourceTracks: [TOUT_DONNER, THUNDERSTRUCK] });
      const [older] = await testDatabase()
        .insert(songTable)
        .values({ title: 'Before the column', status: 'idea' })
        .returning({ id: songTable.id });

      expect(await readSong(mashup.id)).toMatchObject({
        durationSeconds: 492,
        sourceTracks: [
          { ...TOUT_DONNER, ...NEVER_ASKED },
          { ...THUNDERSTRUCK, ...NEVER_ASKED },
        ],
      });
      expect((await readSong(older?.id ?? '')).sourceTracks).toEqual([]);
    });

    it.each([
      ['source tracks and a Deezer track of its own', { deezerTrackId: HELD_DEEZER_TRACK_ID }],
      [
        'more than twelve source tracks',
        {
          sourceTracks: Array.from({ length: SOURCE_TRACKS_MAX + 1 }, (_, index) => ({
            ...THUNDERSTRUCK,
            deezerTrackId: String(index),
          })),
        },
      ],
      ['one source track twice', { sourceTracks: [THUNDERSTRUCK, THUNDERSTRUCK] }],
    ])('refuses a save naming %s', async (_refused, body) => {
      const { createSourced, post, put, readSong } = await openSourcedCatalogue();
      const stored = await createSourced({ sourceTracks: [TOUT_DONNER] });
      const refused = { sourceTracks: [THUNDERSTRUCK], ...body };

      expect((await post(refused)).status).toBe(400);
      expect((await put(stored.id, refused)).status).toBe(400);
      expect(await readSong(stored.id)).toEqual(stored);
    });

    it('takes a source track that is the own track of a song or a source track of another', async () => {
      const { createSourced, post } = await openSourcedCatalogue();
      await post({ title: 'Thunderstruck', deezerTrackId: THUNDERSTRUCK.deezerTrackId });

      const first = await post({ sourceTracks: [THUNDERSTRUCK] });
      const second = await createSourced({ sourceTracks: [THUNDERSTRUCK] });

      expect(first.status).toBe(201);
      expect(second.sourceTracks).toEqual([{ ...THUNDERSTRUCK, ...NEVER_ASKED }]);
    });

    it('removes the own track of a song when a save names source tracks only', async () => {
      const { put, readSong } = await openSourcedCatalogue();
      const songId = await insertCheckedSong(NAMED_SPOTIFY_TRACK_ID);
      await put(songId, { album: 'Random Access Memories', deezerAlbumId: '6575789' });

      const saved = await put(songId, { sourceTracks: [THUNDERSTRUCK] });

      expect(saved.status).toBe(200);
      expect(await readSong(songId)).toMatchObject({
        ...NO_OWN_TRACK,
        durationSeconds: THUNDERSTRUCK.durationSeconds,
        sourceTracks: [{ ...THUNDERSTRUCK, ...NEVER_ASKED }],
      });
    });

    it('stores no album, ISRC or Spotify track beside source tracks, and asks Spotify nothing', async () => {
      const { memberId } = await openSourcedCatalogue();
      const fetcher = vi.fn<NonNullable<SpotifyLookupOptions['fetcher']>>();
      const options = { ...spotifyAnswering({}), fetcher };
      const ownTrackLeftovers = { album: 'Discovery', deezerAlbumId: '302127', isrcs: [ISRC] };

      const created = await insertSongWithoutNotice(
        songCreateInputSchema.parse({
          title: 'Mashup',
          status: 'idea',
          sourceTracks: [THUNDERSTRUCK],
          spotifyTrackId: NAMED_SPOTIFY_TRACK_ID,
          ...ownTrackLeftovers,
        }),
        options,
      );
      if (created.kind !== 'ok') throw new Error(created.kind);
      const patched = await patchSong(
        created.song.id,
        { sourceTracks: [TOUT_DONNER], ...ownTrackLeftovers },
        { memberId, now: CHECKED_NOW },
        options,
      );

      expect(created.song).toMatchObject(NO_OWN_TRACK);
      expect(patched).toMatchObject({ kind: 'ok', song: NO_OWN_TRACK });
      expect(fetcher).not.toHaveBeenCalled();
    });

    it('refuses an own track alone on a song that holds source tracks, and takes it with an emptied list', async () => {
      const { createSourced, put, readSong } = await openSourcedCatalogue();
      const mashup = await createSourced({ sourceTracks: [THUNDERSTRUCK] });

      const refused = await put(mashup.id, { deezerTrackId: HELD_DEEZER_TRACK_ID });
      const afterRefusal = await readSong(mashup.id);
      const swapped = await put(mashup.id, {
        deezerTrackId: HELD_DEEZER_TRACK_ID,
        sourceTracks: [],
      });
      const changedAgain = await put(mashup.id, { deezerTrackId: OTHER_DEEZER_TRACK_ID });

      expect(refused.status).toBe(400);
      expect(await readJson(refused, z.object({ error: z.string() }))).toEqual({
        error: 'song-holds-source-tracks',
      });
      expect(afterRefusal).toEqual(mashup);
      expect(swapped.status).toBe(200);
      expect(changedAgain.status).toBe(200);
      expect(await readSong(mashup.id)).toMatchObject({
        deezerTrackId: OTHER_DEEZER_TRACK_ID,
        sourceTracks: [],
      });
    });

    it.each([
      { album: 'Discovery' },
      { deezerAlbumId: '302127' },
      { isrcs: [ISRC] },
      { spotifyTrackId: NAMED_SPOTIFY_TRACK_ID },
      { deezerTrackId: HELD_DEEZER_TRACK_ID, durationSeconds: null },
    ])(
      'refuses %o alone on a song that holds source tracks, and takes it on one that holds none',
      async (ownTrack) => {
        const { createSourced, put, readSong } = await openSourcedCatalogue();
        const mashup = await createSourced({ sourceTracks: [THUNDERSTRUCK] });
        const plain = await createSourced({ title: 'Plain' });

        const refused = await put(mashup.id, ownTrack);

        expect(refused.status).toBe(400);
        expect(await readSong(mashup.id)).toEqual(mashup);
        expect((await put(plain.id, ownTrack)).status).toBe(200);
        expect(await readSong(plain.id)).toMatchObject(ownTrack);
      },
    );

    it.each([
      {
        kind: 'an own track',
        waiting: { deezerTrackId: HELD_DEEZER_TRACK_ID },
        meanwhile: { sourceTracks: JSON.stringify([{ ...THUNDERSTRUCK, ...NEVER_ASKED }]) },
        status: 400,
      },
      {
        kind: 'source tracks',
        waiting: { sourceTracks: [THUNDERSTRUCK] },
        meanwhile: { deezerTrackId: HELD_DEEZER_TRACK_ID },
        status: 200,
      },
    ])(
      'keeps the source tracks alone when a save of $kind waits for a save of the other kind',
      async ({ waiting, meanwhile, status }) => {
        const { createSourced, put, readSong } = await openSourcedCatalogue();
        const song = await createSourced({});

        const answer = await runWhileWaitingOnHold(
          async (transaction) =>
            await transaction
              .select({ id: songTable.id })
              .from(songTable)
              .where(eq(songTable.id, song.id))
              .for('update'),
          async () => await put(song.id, waiting),
          async (transaction) =>
            await transaction.update(songTable).set(meanwhile).where(eq(songTable.id, song.id)),
        );

        expect(answer.status).toBe(status);
        expect(await readSong(song.id)).toMatchObject({
          deezerTrackId: null,
          sourceTracks: [THUNDERSTRUCK],
        });
      },
    );

    it('answers 404 to a save of source tracks or of an own track on a missing song', async () => {
      const { put } = await openSourcedCatalogue();

      expect((await put(crypto.randomUUID(), { sourceTracks: [THUNDERSTRUCK] })).status).toBe(404);
      expect((await put(crypto.randomUUID(), { deezerTrackId: '1' })).status).toBe(404);
    });

    it('keeps the Spotify answer of each source track a save keeps', async () => {
      const { createSourced, put, readSong } = await openSourcedCatalogue();
      const mashup = await createSourced({ sourceTracks: [THUNDERSTRUCK] });
      await storeSourceTracks(mashup.id, JSON.stringify([{ ...THUNDERSTRUCK, ...ANSWERED }]));

      await put(mashup.id, { sourceTracks: [TOUT_DONNER, THUNDERSTRUCK] });

      expect((await readSong(mashup.id)).sourceTracks).toEqual([
        { ...TOUT_DONNER, ...NEVER_ASKED },
        { ...THUNDERSTRUCK, ...ANSWERED },
      ]);
    });

    it('keeps a Spotify answer written while the save waits for the song', async () => {
      const { createSourced, put, readSong } = await openSourcedCatalogue();
      const mashup = await createSourced({ sourceTracks: [THUNDERSTRUCK] });

      await runWhileWaitingOnHold(
        async (transaction) =>
          await transaction
            .select({ id: songTable.id })
            .from(songTable)
            .where(eq(songTable.id, mashup.id))
            .for('update'),
        async () => await put(mashup.id, { sourceTracks: [THUNDERSTRUCK, TOUT_DONNER] }),
        async (transaction) =>
          await transaction
            .update(songTable)
            .set({ sourceTracks: JSON.stringify([{ ...THUNDERSTRUCK, ...ANSWERED }]) })
            .where(eq(songTable.id, mashup.id)),
      );

      expect((await readSong(mashup.id)).sourceTracks).toEqual([
        { ...THUNDERSTRUCK, ...ANSWERED },
        { ...TOUT_DONNER, ...NEVER_ASKED },
      ]);
    });

    it('follows the sum until a duration is typed, then leaves the typed one alone', async () => {
      const { createSourced, put, readSong } = await openSourcedCatalogue();
      const mashup = await createSourced({ sourceTracks: [THUNDERSTRUCK] });
      const readDuration = async () => (await readSong(mashup.id)).durationSeconds;

      await put(mashup.id, { sourceTracks: [THUNDERSTRUCK, TOUT_DONNER] });
      const summed = await readDuration();
      await put(mashup.id, { durationSeconds: 330 });
      await put(mashup.id, { sourceTracks: [TOUT_DONNER] });

      expect(summed).toBe(492);
      expect(await readDuration()).toBe(330);
    });

    it('brings the sum back when a save empties the duration and names nothing else', async () => {
      const { createSourced, put, readSong } = await openSourcedCatalogue();
      const mashup = await createSourced({ sourceTracks: [THUNDERSTRUCK], durationSeconds: 330 });
      const plain = await createSourced({ title: 'Plain', durationSeconds: 330 });

      await put(mashup.id, { durationSeconds: null });
      await put(plain.id, { durationSeconds: null });

      expect(await readSong(mashup.id)).toEqual({
        ...mashup,
        durationSeconds: THUNDERSTRUCK.durationSeconds,
      });
      expect((await readSong(plain.id)).durationSeconds).toBeNull();
    });

    it('keeps a duration one member typed when another, who never saw it, removes a source track', async () => {
      const { createSourced, put, readSong } = await openSourcedCatalogue();
      const third = { ...THUNDERSTRUCK, deezerTrackId: '3135556', durationSeconds: 108 };
      const mashup = await createSourced({ sourceTracks: [THUNDERSTRUCK, TOUT_DONNER, third] });

      await put(mashup.id, { durationSeconds: 330 });
      await put(mashup.id, { sourceTracks: [THUNDERSTRUCK, TOUT_DONNER] });
      const kept = (await readSong(mashup.id)).durationSeconds;
      await put(mashup.id, { durationSeconds: null, sourceTracks: [TOUT_DONNER] });

      expect(mashup.durationSeconds).toBe(600);
      expect(kept).toBe(330);
      expect((await readSong(mashup.id)).durationSeconds).toBe(200);
    });

    it('says on the wide event how many source tracks a save stored, and whether its duration was typed', async () => {
      const { createSourced, put } = await openSourcedCatalogue();
      const readCreateEvents = captureWideEvents();
      const mashup = await createSourced({ sourceTracks: [THUNDERSTRUCK, TOUT_DONNER] });
      const createEvents = readCreateEvents();
      vi.restoreAllMocks();
      const readUpdateEvents = captureWideEvents();
      await put(mashup.id, { durationSeconds: 330 });

      expect(createEvents).toContain('"song.source_track_count":2');
      expect(createEvents).toContain('"song.duration_typed":false');
      expect(readUpdateEvents()).toContain('"song.source_track_count":2');
      expect(readUpdateEvents()).toContain('"song.duration_typed":true');
    });

    describe('two members change the source tracks of one song', () => {
      const conflictEnvelope = z.object({ error: z.string() });
      const trackIdsSchema = z.array(z.looseObject({ deezerTrackId: z.string() }));

      async function openMashup(sourceTracks: readonly Record<string, unknown>[]) {
        const catalogue = await openSourcedCatalogue();
        const mashup = await catalogue.createSourced({ sourceTracks });
        const seen = trackIdsSchema.parse(sourceTracks).map((track) => track.deezerTrackId);
        const save = async (written: readonly unknown[], extra: Record<string, unknown> = {}) =>
          await catalogue.put(mashup.id, {
            sourceTracks: written,
            sourceTracksSeen: seen,
            ...extra,
          });
        const readTracks = async () => (await catalogue.readSong(mashup.id)).sourceTracks;
        const readIds = async () =>
          trackIdsSchema.parse(await readTracks()).map((track) => track.deezerTrackId);
        return { ...catalogue, mashup, save, readTracks, readIds };
      }

      it.each([
        {
          first: [TOUT_DONNER, THUNDERSTRUCK],
          second: [THUNDERSTRUCK, TOUT_DONNER, GET_LUCKY],
          arriving: 'the order then the addition',
        },
        {
          first: [THUNDERSTRUCK, TOUT_DONNER, GET_LUCKY],
          second: [TOUT_DONNER, THUNDERSTRUCK],
          arriving: 'the addition then the order',
        },
      ])(
        'keeps an order and an addition, the added track after the one it followed, $arriving',
        async ({ first, second }) => {
          const { save, readIds } = await openMashup([THUNDERSTRUCK, TOUT_DONNER]);

          const statuses = [(await save(first)).status, (await save(second)).status];

          expect(statuses).toEqual([200, 200]);
          expect(await readIds()).toEqual(
            [TOUT_DONNER, GET_LUCKY, THUNDERSTRUCK].map((track) => track.deezerTrackId),
          );
        },
      );

      it.each([
        {
          first: [TOUT_DONNER],
          second: [THUNDERSTRUCK, TOUT_DONNER, GET_LUCKY],
          arriving: 'the removal then the addition',
        },
        {
          first: [THUNDERSTRUCK, TOUT_DONNER, GET_LUCKY],
          second: [TOUT_DONNER],
          arriving: 'the addition then the removal',
        },
      ])(
        'keeps a removed track removed and an added track added, $arriving',
        async ({ first, second }) => {
          const { save, readIds } = await openMashup([THUNDERSTRUCK, TOUT_DONNER]);

          await save(first);
          const later = await save(second);

          expect(later.status).toBe(200);
          expect(await readIds()).toEqual(
            [TOUT_DONNER, GET_LUCKY].map((track) => track.deezerTrackId),
          );
        },
      );

      it.each([
        {
          first: [TOUT_DONNER, THUNDERSTRUCK, GET_LUCKY],
          second: [GET_LUCKY, TOUT_DONNER, THUNDERSTRUCK],
        },
        {
          first: [GET_LUCKY, TOUT_DONNER, THUNDERSTRUCK],
          second: [TOUT_DONNER, THUNDERSTRUCK, GET_LUCKY],
        },
      ])(
        'refuses the later of two different orders, and leaves the stored list as it is',
        async ({ first, second }) => {
          const { save, readIds } = await openMashup([THUNDERSTRUCK, TOUT_DONNER, GET_LUCKY]);

          await save(first);
          const later = await save(second);

          expect(later.status).toBe(CONFLICT);
          expect(await readJson(later, conflictEnvelope)).toEqual({
            error: 'source-tracks-conflict',
          });
          expect(await readIds()).toEqual(first.map((track) => track.deezerTrackId));
        },
      );

      it('refuses the later order when it waited for the earlier one to be stored', async () => {
        const { mashup, save, readIds } = await openMashup([THUNDERSTRUCK, TOUT_DONNER, GET_LUCKY]);
        const earlier = [TOUT_DONNER, THUNDERSTRUCK, GET_LUCKY].map((track) => ({
          ...track,
          ...NEVER_ASKED,
        }));

        const later = await runWhileWaitingOnHold(
          async (transaction) =>
            await transaction
              .select({ id: songTable.id })
              .from(songTable)
              .where(eq(songTable.id, mashup.id))
              .for('update'),
          async () => await save([GET_LUCKY, TOUT_DONNER, THUNDERSTRUCK]),
          async (transaction) =>
            await transaction
              .update(songTable)
              .set({ sourceTracks: JSON.stringify(earlier) })
              .where(eq(songTable.id, mashup.id)),
        );

        expect(later.status).toBe(CONFLICT);
        expect(await readIds()).toEqual(
          [TOUT_DONNER, THUNDERSTRUCK, GET_LUCKY].map((track) => track.deezerTrackId),
        );
      });

      it('refuses a merge that would hold more than twelve source tracks', async () => {
        const seen = Array.from({ length: SOURCE_TRACKS_MAX - 1 }, (_, index) => ({
          ...THUNDERSTRUCK,
          deezerTrackId: `seen-${index}`,
        }));
        const { save, readIds } = await openMashup(seen);

        const first = await save([...seen, TOUT_DONNER]);
        const later = await save([...seen, GET_LUCKY]);

        expect(first.status).toBe(200);
        expect(later.status).toBe(CONFLICT);
        expect(await readIds()).toEqual([...seen, TOUT_DONNER].map((track) => track.deezerTrackId));
      });

      it('applies as it is sent a change whose author saw the stored list', async () => {
        const { save, readTracks } = await openMashup([THUNDERSTRUCK, TOUT_DONNER]);
        const readEvents = captureWideEvents();

        const saved = await save([GET_LUCKY, THUNDERSTRUCK]);

        expect(saved.status).toBe(200);
        expect(await readTracks()).toEqual([
          { ...GET_LUCKY, ...NEVER_ASKED },
          { ...THUNDERSTRUCK, ...NEVER_ASKED },
        ]);
        expect(readEvents()).toContain('"song.source_tracks_merged":false');
      });

      it('keeps the Spotify answers of the tracks that stay in a merged list', async () => {
        const { mashup, save, readTracks } = await openMashup([THUNDERSTRUCK, TOUT_DONNER]);
        const stored = [
          { ...THUNDERSTRUCK, ...ANSWERED },
          { ...TOUT_DONNER, ...NEVER_ASKED },
          { ...GET_LUCKY, ...ANSWERED },
        ];
        await storeSourceTracks(mashup.id, JSON.stringify(stored));

        await save([TOUT_DONNER, THUNDERSTRUCK]);

        expect(await readTracks()).toEqual([
          { ...TOUT_DONNER, ...NEVER_ASKED },
          { ...GET_LUCKY, ...ANSWERED },
          { ...THUNDERSTRUCK, ...ANSWERED },
        ]);
      });

      it('lasts the sum of the merged list, unless a member typed a duration', async () => {
        const summed = await openMashup([THUNDERSTRUCK, TOUT_DONNER]);
        const typed = await openMashup([THUNDERSTRUCK, TOUT_DONNER]);
        await typed.put(typed.mashup.id, { durationSeconds: 330 });

        for (const { save } of [summed, typed]) {
          await save([THUNDERSTRUCK, TOUT_DONNER, GET_LUCKY]);
          await save([TOUT_DONNER]);
        }

        expect((await summed.readSong(summed.mashup.id)).durationSeconds).toBe(308);
        expect((await typed.readSong(typed.mashup.id)).durationSeconds).toBe(330);
      });

      it('says on the wide event that a save was merged, and that one conflicted', async () => {
        const { save } = await openMashup([THUNDERSTRUCK, TOUT_DONNER, GET_LUCKY]);
        await save([
          THUNDERSTRUCK,
          TOUT_DONNER,
          GET_LUCKY,
          { ...THUNDERSTRUCK, deezerTrackId: 'added' },
        ]);
        const readMergedEvents = captureWideEvents();
        await save([TOUT_DONNER, THUNDERSTRUCK, GET_LUCKY]);
        const mergedEvents = readMergedEvents();
        vi.restoreAllMocks();
        const readConflictEvents = captureWideEvents();
        await save([GET_LUCKY, TOUT_DONNER, THUNDERSTRUCK]);

        expect(mergedEvents).toContain('"song.source_tracks_merged":true');
        expect(mergedEvents).toContain('"song.source_tracks_conflict":false');
        expect(readConflictEvents()).toContain('"song.source_tracks_conflict":true');
        expect(readConflictEvents()).toContain('"song.source_tracks_merged":false');
      });

      it('refuses an own track beside the source tracks another member added meanwhile', async () => {
        const { mashup, save, put, readSong } = await openMashup([THUNDERSTRUCK, TOUT_DONNER]);
        await save([THUNDERSTRUCK, TOUT_DONNER, GET_LUCKY]);

        const swapped = await save([], { deezerTrackId: HELD_DEEZER_TRACK_ID });
        const afterRefusal = await readSong(mashup.id);
        const seenWhole = await put(mashup.id, {
          deezerTrackId: HELD_DEEZER_TRACK_ID,
          sourceTracks: [],
          sourceTracksSeen: [THUNDERSTRUCK, TOUT_DONNER, GET_LUCKY].map(
            (track) => track.deezerTrackId,
          ),
        });

        expect(swapped.status).toBe(CONFLICT);
        expect(afterRefusal).toMatchObject({ deezerTrackId: null });
        expect(afterRefusal.sourceTracks).toHaveLength(3);
        expect(seenWhole.status).toBe(200);
      });

      it('refuses source tracks on a song that took an own track since their author saw it', async () => {
        const { mashup, save, put, readSong } = await openMashup([THUNDERSTRUCK, TOUT_DONNER]);
        await put(mashup.id, { deezerTrackId: HELD_DEEZER_TRACK_ID, sourceTracks: [] });

        const later = await save([TOUT_DONNER, THUNDERSTRUCK, GET_LUCKY]);

        expect(later.status).toBe(CONFLICT);
        expect(await readSong(mashup.id)).toMatchObject({
          deezerTrackId: HELD_DEEZER_TRACK_ID,
          sourceTracks: [],
        });
      });
    });

    it.each(['not json', '{"deezerTrackId":"1"}'])(
      'opens a song whose stored list is %s with an empty list, and names it on the wide event',
      async (unreadable) => {
        const { createSourced, readSong } = await openSourcedCatalogue();
        const mashup = await createSourced({ sourceTracks: [THUNDERSTRUCK] });
        await storeSourceTracks(mashup.id, unreadable);
        const readEvents = captureWideEvents();

        expect((await readSong(mashup.id)).sourceTracks).toEqual([]);
        expect(readEvents()).toContain(`"song.source_tracks_unread":"${mashup.id}"`);
      },
    );
  });

  describe('two members change the lineup or the charts of one song', () => {
    const playedSchema = z.object({
      song: z.object({
        defaultLineup: z.record(z.string(), z.array(z.string())),
        charts: z.array(z.unknown()),
      }),
    });
    const conflictSchema = z.object({ error: z.string(), fields: z.array(z.string()) });

    async function openPlayedSong() {
      const { app, cookieHeader, memberId } = await buildAuthenticatedApp();
      const instrumentIds: string[] = [];
      for (const name of ['Bass', 'Drums', 'Keys']) {
        const created = await jsonRequest(app, '/api/instruments', {
          method: 'POST',
          body: { name, family: 'other' },
          cookieHeader,
        });
        const answered = z.object({ instrument: z.object({ id: z.guid() }) });
        instrumentIds.push((await readJson(created, answered)).instrument.id);
      }
      const [bass = '', drums = '', keys = ''] = instrumentIds;
      const created = await jsonRequest(app, '/api/songs', {
        method: 'POST',
        body: {
          title: 'Naima',
          status: 'idea',
          defaultLineup: { [memberId]: [bass] },
          charts: [chordProChartForEveryInstrument('[Am]Old')],
        },
        cookieHeader,
      });
      const { id } = (await readJson(created, singleEnvelope)).song;
      const readSong = async () =>
        (await readJson(await jsonRequest(app, `/api/songs/${id}`, { cookieHeader }), playedSchema))
          .song;
      const seen = await readSong();
      const put = async (written: Record<string, unknown>) =>
        await jsonRequest(app, `/api/songs/${id}`, {
          method: 'PUT',
          body: {
            ...written,
            seen: Object.fromEntries(
              Object.entries(seen).filter(([field]) => Object.hasOwn(written, field)),
            ),
          },
          cookieHeader,
        });
      return {
        put,
        readSong,
        lineups: [{ [memberId]: [drums] }, { [memberId]: [keys] }],
        charts: [
          [chordProChartForEveryInstrument('[G]Ada')],
          [chordProChartForEveryInstrument('[C]Bob')],
        ],
      };
    }

    it.each([
      { field: 'defaultLineup' as const, isAdaFirst: true },
      { field: 'defaultLineup' as const, isAdaFirst: false },
      { field: 'charts' as const, isAdaFirst: true },
      { field: 'charts' as const, isAdaFirst: false },
    ])(
      'refuses the later $field typed over the one both members saw, Ada first $isAdaFirst',
      async ({ field, isAdaFirst }) => {
        const song = await openPlayedSong();
        const values = field === 'charts' ? song.charts : song.lineups;
        const [first, second] = isAdaFirst ? values : values.toReversed();

        const earlier = await song.put({ [field]: first });
        const later = await song.put({ [field]: second });
        const sameAsStored = await song.put({ [field]: first });

        expect(earlier.status).toBe(200);
        expect(later.status).toBe(CONFLICT);
        expect(await readJson(later, conflictSchema)).toEqual({
          error: 'change-conflict',
          fields: [field],
        });
        expect(sameAsStored.status).toBe(200);
        expect((await song.readSong())[field]).toEqual(first);
      },
    );

    it.each([{ isLineupFirst: true }, { isLineupFirst: false }])(
      'keeps the lineup one changed and the charts the other changed, lineup first $isLineupFirst',
      async ({ isLineupFirst }) => {
        const song = await openPlayedSong();
        const [defaultLineup] = song.lineups;
        const [charts] = song.charts;
        const changes = [{ defaultLineup }, { charts }];
        const [first = {}, second = {}] = isLineupFirst ? changes : changes.toReversed();

        const statuses = [(await song.put(first)).status, (await song.put(second)).status];

        expect(statuses).toEqual([200, 200]);
        expect(await song.readSong()).toEqual({ defaultLineup, charts });
      },
    );
  });

  describe('two members change one field of a song', () => {
    const artistSchema = z.object({ song: z.object({ artist: z.string(), title: z.string() }) });
    const conflictSchema = z.object({ error: z.string(), fields: z.array(z.string()) });

    async function openSongByVolt() {
      const { app, cookieHeader } = await buildAuthenticatedApp();
      const created = await jsonRequest(app, '/api/songs', {
        method: 'POST',
        body: { title: 'Naima', artist: 'Volt', status: 'idea' },
        cookieHeader,
      });
      const { id } = (await readJson(created, singleEnvelope)).song;
      const put = async (body: Record<string, unknown>) =>
        await jsonRequest(app, `/api/songs/${id}`, { method: 'PUT', body, cookieHeader });
      const readSong = async () =>
        (await readJson(await jsonRequest(app, `/api/songs/${id}`, { cookieHeader }), artistSchema))
          .song;
      return { id, put, readSong };
    }

    it.each([
      { first: 'Ohm', second: 'Amp' },
      { first: 'Amp', second: 'Ohm' },
    ])(
      'refuses the later of two artists typed over one both members saw, $first then $second',
      async ({ first, second }) => {
        const { put, readSong } = await openSongByVolt();
        const seen = { artist: 'Volt' };

        const earlier = await put({ artist: first, seen });
        const later = await put({ artist: second, seen });

        expect(earlier.status).toBe(200);
        expect(later.status).toBe(CONFLICT);
        expect(await readJson(later, conflictSchema)).toEqual({
          error: 'change-conflict',
          fields: ['artist'],
        });
        expect((await readSong()).artist).toBe(first);
      },
    );

    it('refuses the later artist when it waited for the earlier one to be stored', async () => {
      const { id, put, readSong } = await openSongByVolt();

      const later = await runWhileWaitingOnHold(
        async (transaction) =>
          await transaction
            .select({ id: songTable.id })
            .from(songTable)
            .where(eq(songTable.id, id))
            .for('update'),
        async () => await put({ artist: 'Amp', seen: { artist: 'Volt' } }),
        async (transaction) =>
          await transaction.update(songTable).set({ artist: 'Ohm' }).where(eq(songTable.id, id)),
      );

      expect(later.status).toBe(CONFLICT);
      expect((await readSong()).artist).toBe('Ohm');
    });

    it.each([
      { first: { artist: 'Ohm' }, second: { title: 'Giant Steps' } },
      { first: { title: 'Giant Steps' }, second: { artist: 'Ohm' } },
    ])('keeps two different fields of one song, $first then $second', async ({ first, second }) => {
      const { put, readSong } = await openSongByVolt();
      const seen = { artist: 'Volt', title: 'Naima' };

      await put({ ...first, seen });
      const later = await put({ ...second, seen });

      expect(later.status).toBe(200);
      expect(await readSong()).toEqual({ artist: 'Ohm', title: 'Giant Steps' });
    });

    it('refuses as empty a change that names what its author saw and nothing else', async () => {
      const { put, readSong } = await openSongByVolt();

      const empty = await put({ seen: { artist: 'Volt' } });

      expect(empty.status).toBe(400);
      expect(await empty.json()).toEqual({ error: 'empty-update' });
      expect((await readSong()).artist).toBe('Volt');
    });

    it('applies a change that types the value the song already holds, or whose author saw it', async () => {
      const { put, readSong } = await openSongByVolt();
      await put({ artist: 'Ohm', seen: { artist: 'Volt' } });

      const same = await put({ artist: 'Ohm', seen: { artist: 'Volt' } });
      const seenNow = await put({ artist: 'Amp', seen: { artist: 'Ohm' } });

      expect([same.status, seenNow.status]).toEqual([200, 200]);
      expect((await readSong()).artist).toBe('Amp');
    });

    it('says on the wide event which field of a refused change conflicted', async () => {
      const { put } = await openSongByVolt();
      await put({ artist: 'Ohm' });
      const readEvents = captureWideEvents();

      await put({ artist: 'Amp', title: 'Giant Steps', seen: { artist: 'Volt', title: 'Naima' } });

      expect(readEvents()).toContain('"change.conflicting_fields":["artist"]');
      expect(readEvents()).toContain('"refusal.reason":"change-conflict"');
      vi.restoreAllMocks();
    });

    it('refuses a duration typed over one another member typed, unseen', async () => {
      const { put } = await openSongByVolt();
      await put({ durationSeconds: 330 });

      const later = await put({ durationSeconds: 492, seen: { durationSeconds: null } });
      const seenNow = await put({ durationSeconds: 492, seen: { durationSeconds: 330 } });

      expect(later.status).toBe(CONFLICT);
      expect(seenNow.status).toBe(200);
    });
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
