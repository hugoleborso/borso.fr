import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { testDatabase, truncateAllTables } from '../../../test/database-utils';
import {
  callTool,
  prepareAssistantBand,
  refusal,
  seedInstrument,
  useOAuthOrigins,
} from '../../../test/mcp-utils';
import { deviceEndpoint, readSentNotifications } from '../../../test/push-utils';
import DEEZER_FIXTURE from './__fixtures__/deezer-sample.json';
import { songTable } from './songs.schema';
import { SONG_STATUSES } from '@domain/song-status.core';
import { SONG_CHARTS_MAX } from '@domain/input-limits.core';

const OVERRIDE_SCORE = 9;

const createdSchema = z.object({ id: z.guid(), title: z.string() });
const songBodySchema = z.object({
  song: z
    .object({
      id: z.guid(),
      title: z.string(),
      status: z.string(),
      sourceTracks: z.unknown().optional(),
    })
    .loose(),
});
const songsBodySchema = z.object({
  songs: z.array(z.object({ title: z.string() })),
  total: z.number(),
  nextCursor: z.string().optional(),
});

const hitsBodySchema = z.object({
  hits: z.array(
    z.object({ deezerTrackId: z.string(), title: z.string(), artist: z.string() }).loose(),
  ),
});
const sourcedBodySchema = z.object({ song: z.object({ sourceTracks: z.array(z.unknown()) }) });

async function readSongRow(id: string) {
  const rows = await testDatabase().select().from(songTable).where(eq(songTable.id, id));
  return rows[0];
}

/**
 * @FollowsBlueprint test-back-e2e
 */
describe('songs tools (back-e2e)', () => {
  useOAuthOrigins();

  beforeEach(async () => {
    await truncateAllTables(testDatabase());
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates, reads, finds, updates and deletes a song by title, answering short confirmations', async () => {
    const band = await prepareAssistantBand();
    const { assistant } = band;

    const created = createdSchema.parse(
      (await callTool(assistant, 'save_song', { title: 'Seven Nation Army', status: 'idea' })).body,
    );
    const read = songBodySchema.parse(
      (await callTool(assistant, 'get_song', { song: 'seven nation' })).body,
    );
    const found = await callTool(assistant, 'find_songs', { query: 'army' });
    const updated = await callTool(assistant, 'save_song', {
      song: 'Seven Nation Army',
      status: 'wip',
    });
    const stored = await readSongRow(created.id);
    const deleted = await callTool(assistant, 'delete', { kind: 'song', id: created.id });

    expect(read.song).toEqual({
      id: created.id,
      title: 'Seven Nation Army',
      status: 'idea',
      origin: 'cover',
      lineup: {},
      charts: [],
      mastery: [],
    });
    expect(found.body).toEqual({
      songs: [{ id: created.id, title: 'Seven Nation Army', status: 'idea' }],
      total: 1,
    });
    expect(updated).toEqual({ isError: false, body: { id: created.id, updated: ['status'] } });
    expect(stored?.status).toBe('wip');
    expect(stored?.artist).toBe('');
    expect(deleted).toEqual({ isError: false, body: { id: created.id, deleted: true } });
    expect(await readSongRow(created.id)).toBeUndefined();
  });

  it('pages a long catalogue and names every song an ambiguous title could mean', async () => {
    const band = await prepareAssistantBand();
    const { assistant } = band;
    const first = createdSchema.parse(
      (await callTool(assistant, 'save_song', { title: 'Creep', status: 'idea' })).body,
    );
    const second = createdSchema.parse(
      (await callTool(assistant, 'save_song', { title: 'Creep', status: 'wip', artist: 'TLC' }))
        .body,
    );

    const firstPage = songsBodySchema.parse(
      (await callTool(assistant, 'find_songs', { limit: 1 })).body,
    );
    const ambiguous = await callTool(assistant, 'get_song', { song: 'creep' });

    expect(firstPage.songs).toHaveLength(1);
    expect(firstPage).toMatchObject({ total: 2, nextCursor: '1' });
    expect(ambiguous).toEqual({
      isError: true,
      body: {
        error: 'song-ambiguous',
        reference: 'creep',
        candidates: expect.arrayContaining([
          { id: first.id, label: 'Creep' },
          { id: second.id, label: 'Creep', hint: 'TLC' },
        ]),
      },
    });
  });

  it('answers the refusal codes the routes answer', async () => {
    const band = await prepareAssistantBand();
    const { assistant } = band;
    const unknownId = randomUUID();
    const deezerTrackId = 'deezer-3135556';
    const holder = createdSchema.parse(
      (await callTool(assistant, 'save_song', { title: 'Creep', status: 'idea', deezerTrackId }))
        .body,
    );

    const missing = await callTool(assistant, 'get_song', { song: unknownId });
    const missingUpdate = await callTool(assistant, 'save_song', { song: unknownId, notes: 'x' });
    const emptyUpdate = await callTool(assistant, 'save_song', { song: holder.id });
    const missingDelete = await callTool(assistant, 'delete', { kind: 'song', id: unknownId });
    const missingTitle = await callTool(assistant, 'delete', { kind: 'song', id: 'Karma Police' });
    const missingField = await callTool(assistant, 'save_song', { title: 'Karma Police' });
    const duplicate = await callTool(assistant, 'save_song', {
      title: 'Creep (live)',
      status: 'idea',
      deezerTrackId,
    });

    expect(missing).toEqual({ isError: true, body: { error: 'not-found' } });
    expect(missingUpdate).toEqual({ isError: true, body: { error: 'not-found' } });
    expect(emptyUpdate).toEqual({ isError: true, body: { error: 'empty-update' } });
    expect(missingDelete).toEqual({ isError: true, body: { error: 'not-found' } });
    expect(missingTitle).toEqual({
      isError: true,
      body: { error: 'song-not-found', reference: 'Karma Police' },
    });
    expect(missingField).toEqual({
      isError: true,
      body: {
        error: 'invalid-input',
        fields: {
          status: `Invalid option: expected one of ${SONG_STATUSES.map((status) => `"${status}"`).join('|')}`,
        },
      },
    });
    expect(duplicate).toEqual({
      isError: true,
      body: { error: 'deezer-track-taken', songId: holder.id, songTitle: 'Creep' },
    });
  });

  it('refuses to move a song onto a Deezer track another song holds', async () => {
    const band = await prepareAssistantBand();
    const { assistant } = band;
    const holder = createdSchema.parse(
      (
        await callTool(assistant, 'save_song', {
          title: 'Creep',
          status: 'idea',
          deezerTrackId: 'deezer-1',
        })
      ).body,
    );
    await callTool(assistant, 'save_song', { title: 'Karma Police', status: 'idea' });

    const moved = await callTool(assistant, 'save_song', {
      song: 'Karma Police',
      deezerTrackId: 'deezer-1',
    });

    expect(moved).toEqual({
      isError: true,
      body: { error: 'deezer-track-taken', songId: holder.id, songTitle: 'Creep' },
    });
  });

  it('adds a song then sets its default lineup by name as the member, notifying the other members only', async () => {
    const band = await prepareAssistantBand();
    const { assistant } = band;
    await seedInstrument(band.hugo, { name: 'Guitare', family: 'harmonic' });
    const created = createdSchema.parse(
      (await callTool(assistant, 'save_song', { title: 'Creep', status: 'idea' })).body,
    );

    const lineup = await callTool(assistant, 'save_song', {
      song: 'Creep',
      defaultLineup: { Léa: 'guitare' },
    });
    const read = songBodySchema.parse(
      (await callTool(assistant, 'get_song', { song: 'Creep' })).body,
    );
    const stored = await readSongRow(created.id);
    const sent = readSentNotifications(band.send);
    const unknownMember = await callTool(assistant, 'save_song', {
      song: 'Creep',
      defaultLineup: { Marc: 'Guitare' },
    });

    expect(lineup).toEqual({
      isError: false,
      body: { id: created.id, updated: ['defaultLineup'] },
    });
    expect(read.song).toMatchObject({ lineup: { Léa: 'Guitare' } });
    expect(stored?.defaultLineup).toContain(band.lea.memberId);
    expect(sent.map(({ endpoint, messageKey }) => ({ endpoint, messageKey }))).toEqual([
      { endpoint: deviceEndpoint('lea-phone'), messageKey: 'song-created' },
      { endpoint: deviceEndpoint('lea-phone'), messageKey: 'song-lineup-changed' },
    ]);
    expect(unknownMember).toEqual({
      isError: true,
      body: { error: 'member-not-found', reference: 'Marc' },
    });
  });

  it('stores the instruments of each chart from their names, and refuses an unknown name or a seventh chart', async () => {
    const band = await prepareAssistantBand();
    const { assistant } = band;
    const guitarId = await seedInstrument(band.hugo, { name: 'Guitare', family: 'harmonic' });
    const created = createdSchema.parse(
      (
        await callTool(assistant, 'save_song', {
          title: 'Creep',
          status: 'idea',
          charts: [
            { kind: 'chordpro', text: '[G]Grid' },
            { kind: 'chordpro', text: '[G]Tab', instruments: ['guitare'], label: 'Solo' },
          ],
        })
      ).body,
    );

    const summary = songBodySchema.parse(
      (await callTool(assistant, 'get_song', { song: 'Creep' })).body,
    );
    const stored = await readSongRow(created.id);
    const unknownInstrument = await callTool(assistant, 'save_song', {
      song: 'Creep',
      charts: [{ kind: 'chordpro', text: '[G]Tab', instruments: ['Ukulélé'] }],
    });
    const seventh = await callTool(assistant, 'save_song', {
      song: 'Creep',
      charts: Array.from({ length: SONG_CHARTS_MAX + 1 }, () => ({
        kind: 'chordpro',
        text: '[G]',
      })),
    });
    const { tools } = await assistant.listTools();
    const saveSongInput = JSON.stringify(tools.find((tool) => tool.name === 'save_song'));

    expect(summary.song).toMatchObject({
      charts: [{ kind: 'chordpro' }, { kind: 'chordpro', instruments: ['Guitare'], label: 'Solo' }],
    });
    expect(JSON.parse(stored?.charts ?? 'null')).toEqual([
      { kind: 'chordpro', text: '[G]Grid', instrumentIds: [], label: null },
      { kind: 'chordpro', text: '[G]Tab', instrumentIds: [guitarId], label: 'Solo' },
    ]);
    expect(stored?.chart).toBeNull();
    expect(unknownInstrument).toEqual({
      isError: true,
      body: { error: 'instrument-not-found', reference: 'Ukulélé' },
    });
    expect(seventh.isError).toBe(true);
    expect(saveSongInput).toContain('"charts"');
    expect(saveSongInput).not.toContain('"chart"');
  });

  it('sets a score for one song, reads it with the song and in the history, then removes it', async () => {
    const band = await prepareAssistantBand();
    const { assistant } = band;
    await seedInstrument(band.hugo, { name: 'Bass', family: 'harmonic' });
    const created = createdSchema.parse(
      (await callTool(assistant, 'save_song', { title: 'Creep', status: 'idea' })).body,
    );
    const key = { song: 'Creep', member: 'Léa', instrument: 'Bass' };

    const saved = await callTool(assistant, 'set_song_mastery', { ...key, score: OVERRIDE_SCORE });
    const read = songBodySchema.parse(
      (await callTool(assistant, 'get_song', { song: 'creep' })).body,
    );
    const detailed = songBodySchema.parse(
      (await callTool(assistant, 'get_song', { song: created.id, detail: true })).body,
    );
    const removed = await callTool(assistant, 'set_song_mastery', { ...key, score: null });
    const removedAgain = await callTool(assistant, 'set_song_mastery', { ...key, score: null });

    expect(saved).toEqual({
      isError: false,
      body: { songId: created.id, member: 'Léa', instrument: 'Bass', score: OVERRIDE_SCORE },
    });
    expect(read.song).toMatchObject({
      mastery: [{ member: 'Léa', instrument: 'Bass', score: OVERRIDE_SCORE }],
    });
    expect(read.song).not.toHaveProperty('masteryHistory');
    expect(detailed.song).toMatchObject({
      masteryHistory: [{ member: 'Léa', instrument: 'Bass', score: OVERRIDE_SCORE }],
    });
    expect(removed).toEqual({
      isError: false,
      body: { songId: created.id, member: 'Léa', instrument: 'Bass' },
    });
    expect(removedAgain).toEqual(refusal('not-found'));
  });

  it('stores search_deezer hits as source tracks, and reads them back as save_song takes them', async () => {
    const band = await prepareAssistantBand();
    const { assistant } = band;
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(DEEZER_FIXTURE));
    const { hits } = hitsBodySchema.parse(
      (await callTool(assistant, 'search_deezer', { q: 'source tracks mcp' })).body,
    );
    const [firstHit, secondHit] = hits;

    const created = createdSchema.parse(
      (
        await callTool(assistant, 'save_song', {
          title: 'Mashup',
          status: 'idea',
          sourceTracks: [firstHit, secondHit],
        })
      ).body,
    );
    const summary = songBodySchema.parse(
      (await callTool(assistant, 'get_song', { song: 'Mashup' })).body,
    );
    const detailed = sourcedBodySchema.parse(
      (await callTool(assistant, 'get_song', { song: 'Mashup', detail: true })).body,
    );
    const savedBack = await callTool(assistant, 'save_song', {
      song: 'Mashup',
      sourceTracks: detailed.song.sourceTracks.toReversed(),
    });
    const stored: unknown = JSON.parse((await readSongRow(created.id))?.sourceTracks ?? 'null');

    expect(summary.song.sourceTracks).toEqual([
      {
        title: 'Get Lucky (Radio Edit - feat. Pharrell Williams and Nile Rodgers)',
        artist: 'Daft Punk',
      },
      { title: 'Get Lucky (feat. Pharrell Williams and Nile Rodgers)', artist: 'Daft Punk' },
    ]);
    expect(savedBack).toEqual({
      isError: false,
      body: { id: created.id, updated: ['sourceTracks'] },
    });
    expect(stored).toMatchObject([
      { deezerTrackId: secondHit?.deezerTrackId, spotifyTrackId: null },
      { deezerTrackId: firstHit?.deezerTrackId, spotifyTrackId: null },
    ]);
  });

  it('takes a source track Deezer describes only by its title', async () => {
    const band = await prepareAssistantBand();
    const created = createdSchema.parse(
      (
        await callTool(band.assistant, 'save_song', {
          title: 'Pragma Struck',
          status: 'idea',
          sourceTracks: [{ deezerTrackId: '1', title: 'Thunderstruck' }],
        })
      ).body,
    );

    const stored: unknown = JSON.parse((await readSongRow(created.id))?.sourceTracks ?? 'null');
    expect(stored).toEqual([
      {
        deezerTrackId: '1',
        deezerAlbumId: null,
        title: 'Thunderstruck',
        artist: '',
        durationSeconds: null,
        isrcs: [],
        spotifyTrackId: null,
        spotifyCheckedAt: null,
      },
    ]);
  });

  it('merges the source tracks an assistant saves with the list it read, and refuses a second order', async () => {
    const band = await prepareAssistantBand();
    const [first, second, third] = ['1', '2', '3'].map((deezerTrackId) => ({
      deezerTrackId,
      title: `Track ${deezerTrackId}`,
    }));
    const created = createdSchema.parse(
      (
        await callTool(band.assistant, 'save_song', {
          title: 'Pragma Struck',
          status: 'idea',
          sourceTracks: [first, second],
        })
      ).body,
    );
    const readStoredIds = async () =>
      z
        .array(z.looseObject({ deezerTrackId: z.string() }))
        .parse(JSON.parse((await readSongRow(created.id))?.sourceTracks ?? 'null'))
        .map((track) => track.deezerTrackId);
    await callTool(band.assistant, 'save_song', {
      song: 'Pragma Struck',
      sourceTracks: [first, second, third],
    });

    const merged = await callTool(band.assistant, 'save_song', {
      song: 'Pragma Struck',
      sourceTracks: [second, first],
      sourceTracksSeen: ['1', '2'],
    });
    const afterMerge = await readStoredIds();
    const refused = await callTool(band.assistant, 'save_song', {
      song: 'Pragma Struck',
      sourceTracks: [third, second, first],
      sourceTracksSeen: ['1', '2', '3'],
    });

    expect(merged).toEqual({ isError: false, body: { id: created.id, updated: ['sourceTracks'] } });
    expect(afterMerge).toEqual(['2', '3', '1']);
    expect(refused).toEqual({ isError: true, body: { error: 'source-tracks-conflict' } });
    expect(await readStoredIds()).toEqual(['2', '3', '1']);
  });

  it('names the version of a source track after its title', async () => {
    const band = await prepareAssistantBand();
    const created = createdSchema.parse(
      (
        await callTool(band.assistant, 'save_song', {
          title: 'Pragma Struck',
          status: 'idea',
          sourceTracks: [{ deezerTrackId: '1', title: 'Thunderstruck', titleVersion: '(Live)' }],
        })
      ).body,
    );

    const stored: unknown = JSON.parse((await readSongRow(created.id))?.sourceTracks ?? 'null');
    expect(stored).toMatchObject([{ title: 'Thunderstruck (Live)' }]);
  });

  it('refuses a source track without a title, and names the field', async () => {
    const band = await prepareAssistantBand();

    const untitled = await callTool(band.assistant, 'save_song', {
      title: 'Pragma Struck',
      status: 'idea',
      sourceTracks: [{ deezerTrackId: '1' }],
    });

    expect(untitled).toMatchObject({ isError: true, body: { error: 'invalid-input' } });
    expect(JSON.stringify(untitled.body)).toContain('title');
  });

  it('refuses an own Deezer track on a song that holds source tracks', async () => {
    const band = await prepareAssistantBand();
    const { assistant } = band;
    const sourceTracks = [{ deezerTrackId: '1', title: 'Thunderstruck' }];
    await callTool(assistant, 'save_song', {
      title: 'Pragma Struck',
      status: 'idea',
      sourceTracks,
    });

    const ownTrackAlone = await callTool(assistant, 'save_song', {
      song: 'Pragma Struck',
      deezerTrackId: '2',
    });
    const both = await callTool(assistant, 'save_song', {
      song: 'Pragma Struck',
      deezerTrackId: '2',
      sourceTracks,
    });

    expect(ownTrackAlone).toEqual(refusal('song-holds-source-tracks'));
    expect(both.isError).toBe(true);
    expect(JSON.stringify(both.body)).toContain('never both');
  });

  it('answers a Deezer outage as the route does', async () => {
    const band = await prepareAssistantBand();
    const { assistant } = band;
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 503 }));

    const search = await callTool(assistant, 'search_deezer', { q: 'nation army mcp outage' });

    expect(search).toEqual({ isError: true, body: { error: 'external-search-unavailable' } });
  });
});
