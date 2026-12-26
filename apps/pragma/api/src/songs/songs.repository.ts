import { type AnyColumn, desc, eq, isNotNull, or, type SQL, sql } from 'drizzle-orm';
import { z } from 'zod';
import { compositionTable } from '../compositions/compositions.schema';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { type DeletionOutcome, selectDeletionOutcome } from '../helpers/persistence/deletion.core';
import { selectWrittenRow, type WrittenRow } from '../helpers/persistence/written-row.utils';
import { resolveSongOrigin, type SongOrigin } from '@domain/song-origin.core';
import { masteryOverrideTable } from '../mastery/mastery.schema';
import { deleteScoreHistoryOfDeletedSong } from '../mastery/mastery.service';
import { setlistEntryTable } from '../setlists/setlists.schema';
import { deleteVotesOfDeletedSong } from '../setlists/voting.service';
import { deleteTakesOfDeletedSong } from '../takes/takes.service';
import { detachTasksOfSongBeingDeleted } from '../tasks/tasks.service';
import { resolveSongCharts } from './song-charts.core';
import {
  type chordChartSchema,
  defaultLineupSchema,
  legacyChordChartSchema,
  songChordChartsRowSchema,
  type songExternalLinkSchema,
  songIsrcsRowSchema,
  songLinksRowSchema,
  songTable,
  songTagsRowSchema,
} from './songs.schema';
import { SONG_STATUSES, type SongStatus } from '@domain/song-status.core';

const songStatusSchema = z.enum(SONG_STATUSES);
export type { SongStatus };
export type SongLink = z.infer<typeof songExternalLinkSchema>;
export type SongChart = z.infer<typeof chordChartSchema>;
export type SongDefaultLineup = z.infer<typeof defaultLineupSchema>;

type SongTableRow = typeof songTable.$inferSelect;

interface SongDecodedColumns {
  status: SongStatus;
  origin: SongOrigin;
  links: SongLink[];
  charts: SongChart[];
  defaultLineup: SongDefaultLineup;
  isrcs: string[];
  tags: string[];
  structureNotes: string;
  gimmickNotes: string;
  notes: string;
}

export type SongRow = Omit<SongTableRow, keyof SongDecodedColumns | 'chart'> & SongDecodedColumns;

type SongColumnNoSaveWrites = 'id' | 'createdAt';

export type SongPersistedShape = Partial<Omit<SongRow, SongColumnNoSaveWrites>>;

export type SongInsertShape = Omit<SongRow, SongColumnNoSaveWrites> & {
  readonly id?: string | undefined;
};

// @FollowsBlueprint repository-projection
const PROJECTION = {
  id: songTable.id,
  title: songTable.title,
  artist: songTable.artist,
  status: songTable.status,
  origin: songTable.origin,
  links: songTable.links,
  chart: songTable.chart,
  charts: songTable.charts,
  tonalityStart: songTable.tonalityStart,
  tonalityEnd: songTable.tonalityEnd,
  defaultLineup: songTable.defaultLineup,
  baseEnergy: songTable.baseEnergy,
  deezerTrackId: songTable.deezerTrackId,
  deezerAlbumId: songTable.deezerAlbumId,
  spotifyTrackId: songTable.spotifyTrackId,
  spotifyCheckedAt: songTable.spotifyCheckedAt,
  album: songTable.album,
  durationSeconds: songTable.durationSeconds,
  isrcs: songTable.isrcs,
  tags: songTable.tags,
  structureNotes: songTable.structureNotes,
  gimmickNotes: songTable.gimmickNotes,
  notes: songTable.notes,
  createdAt: songTable.createdAt,
} as const;

function parseJsonArrayColumn<T>(raw: string | null, schema: z.ZodType<T[]>): T[] {
  if (raw === null) return [];
  const storedValue: unknown = JSON.parse(raw);
  return schema.parse(storedValue);
}

/**
 * @Blueprint repository-json-column
 * @BlueprintName Repository Json Column Boundary
 * @BlueprintUsage Use for a column holding json as text, which is what Aurora DSQL forces because it has no jsonb type.
 * @BlueprintDescription Decodes every text-encoded column in one place: `JSON.parse` into a value annotated `unknown`, then a Zod schema that narrows it, which is why no type assertion is needed. `encodeInsert` and `encodeUpdate` are the matching write side, so the encoded string never leaves this file.
 */
function rowToSong(row: SongTableRow): SongRow {
  const linksRaw: unknown = JSON.parse(row.links);
  const legacyChartRaw: unknown = row.chart === null ? null : JSON.parse(row.chart);
  const chartsRaw: unknown = row.charts === null ? null : JSON.parse(row.charts);
  const defaultLineupRaw: unknown = JSON.parse(row.defaultLineup);
  return {
    id: row.id,
    title: row.title,
    artist: row.artist,
    status: songStatusSchema.parse(row.status),
    origin: resolveSongOrigin(row.origin),
    links: songLinksRowSchema.parse(linksRaw),
    charts: resolveSongCharts(
      chartsRaw === null ? null : songChordChartsRowSchema.parse(chartsRaw),
      legacyChartRaw === null ? null : legacyChordChartSchema.parse(legacyChartRaw),
    ),
    tonalityStart: row.tonalityStart,
    tonalityEnd: row.tonalityEnd,
    defaultLineup: defaultLineupSchema.parse(defaultLineupRaw),
    baseEnergy: row.baseEnergy,
    deezerTrackId: row.deezerTrackId,
    deezerAlbumId: row.deezerAlbumId,
    spotifyTrackId: row.spotifyTrackId,
    spotifyCheckedAt: row.spotifyCheckedAt,
    album: row.album,
    durationSeconds: row.durationSeconds,
    isrcs: parseJsonArrayColumn(row.isrcs, songIsrcsRowSchema),
    tags: parseJsonArrayColumn(row.tags, songTagsRowSchema),
    structureNotes: row.structureNotes ?? '',
    gimmickNotes: row.gimmickNotes ?? '',
    notes: row.notes ?? '',
    createdAt: row.createdAt,
  };
}

type SongInsertEncoded = typeof songTable.$inferInsert;
type SongUpdateEncoded = Partial<SongInsertEncoded>;

function encodeInsert(values: SongInsertShape): SongInsertEncoded {
  return {
    id: values.id,
    title: values.title,
    artist: values.artist,
    status: values.status,
    origin: values.origin,
    links: JSON.stringify(values.links),
    charts: JSON.stringify(values.charts),
    tonalityStart: values.tonalityStart,
    tonalityEnd: values.tonalityEnd,
    defaultLineup: JSON.stringify(values.defaultLineup),
    baseEnergy: values.baseEnergy,
    deezerTrackId: values.deezerTrackId,
    deezerAlbumId: values.deezerAlbumId,
    spotifyTrackId: values.spotifyTrackId,
    spotifyCheckedAt: values.spotifyCheckedAt,
    album: values.album,
    durationSeconds: values.durationSeconds,
    isrcs: JSON.stringify(values.isrcs),
    tags: JSON.stringify(values.tags),
    structureNotes: values.structureNotes,
    gimmickNotes: values.gimmickNotes,
    notes: values.notes,
  };
}

function encodeUpdate(updates: SongPersistedShape): SongUpdateEncoded {
  const encoded: SongUpdateEncoded = {};
  if ('title' in updates && updates.title !== undefined) encoded.title = updates.title;
  if ('artist' in updates && updates.artist !== undefined) encoded.artist = updates.artist;
  if ('status' in updates && updates.status !== undefined) encoded.status = updates.status;
  if ('origin' in updates && updates.origin !== undefined) encoded.origin = updates.origin;
  if ('links' in updates) encoded.links = JSON.stringify(updates.links ?? []);
  if ('charts' in updates) encoded.charts = JSON.stringify(updates.charts ?? []);
  if ('tonalityStart' in updates) encoded.tonalityStart = updates.tonalityStart;
  if ('tonalityEnd' in updates) encoded.tonalityEnd = updates.tonalityEnd;
  if ('defaultLineup' in updates)
    encoded.defaultLineup = JSON.stringify(updates.defaultLineup ?? {});
  if ('baseEnergy' in updates) encoded.baseEnergy = updates.baseEnergy;
  if ('deezerTrackId' in updates) encoded.deezerTrackId = updates.deezerTrackId;
  if ('deezerAlbumId' in updates) encoded.deezerAlbumId = updates.deezerAlbumId;
  if ('spotifyTrackId' in updates) encoded.spotifyTrackId = updates.spotifyTrackId;
  if ('spotifyCheckedAt' in updates) encoded.spotifyCheckedAt = updates.spotifyCheckedAt;
  if ('album' in updates) encoded.album = updates.album;
  if ('durationSeconds' in updates) encoded.durationSeconds = updates.durationSeconds;
  if ('isrcs' in updates) encoded.isrcs = JSON.stringify(updates.isrcs ?? []);
  if ('tags' in updates) encoded.tags = JSON.stringify(updates.tags ?? []);
  if ('structureNotes' in updates) encoded.structureNotes = updates.structureNotes;
  if ('gimmickNotes' in updates) encoded.gimmickNotes = updates.gimmickNotes;
  if ('notes' in updates) encoded.notes = updates.notes;
  return encoded;
}

async function runInOneSongTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
}

export async function listSongsNewestFirst(): Promise<SongRow[]> {
  const database = getDatabase();
  const rows = await database.select(PROJECTION).from(songTable).orderBy(desc(songTable.createdAt));
  return rows.map((row) => rowToSong(row));
}

export async function findSongById(id: string): Promise<SongRow | null> {
  return await findSongByIdWithin(getDatabase(), id);
}

export async function findSongByIdWithin(
  executor: DatabaseExecutor,
  id: string,
): Promise<SongRow | null> {
  const rows = await executor
    .select(PROJECTION)
    .from(songTable)
    .where(eq(songTable.id, id))
    .limit(1);
  const row = rows[0];
  return row === undefined ? null : rowToSong(row);
}

export async function findSongByDeezerTrackId(deezerTrackId: string): Promise<SongRow | null> {
  const database = getDatabase();
  const rows = await database
    .select(PROJECTION)
    .from(songTable)
    .where(eq(songTable.deezerTrackId, deezerTrackId))
    .limit(1);
  const row = rows[0];
  return row === undefined ? null : rowToSong(row);
}

export async function insertSong(values: SongInsertShape): Promise<WrittenRow<SongRow>> {
  return await insertSongOnceWithin(getDatabase(), values);
}

export async function insertSongWithin(
  executor: DatabaseExecutor,
  values: SongInsertShape,
): Promise<SongRow> {
  const written = await insertSongOnceWithin(executor, values);
  return written.row;
}

// @FollowsBlueprint repository-idempotent-upsert
async function insertSongOnceWithin(
  executor: DatabaseExecutor,
  values: SongInsertShape,
): Promise<WrittenRow<SongRow>> {
  const [row] = await executor
    .insert(songTable)
    .values(encodeInsert(values))
    .onConflictDoNothing({ target: songTable.id })
    .returning(PROJECTION);
  return await selectWrittenRow(
    row === undefined ? undefined : rowToSong(row),
    async () => await findSongByIdWithin(executor, values.id ?? ''),
  );
}

function spotifyTrackOfTheStoredDeezerTrack(updates: SongPersistedShape): {
  readonly spotifyTrackId?: SQL;
} {
  if (updates.spotifyTrackId !== undefined || updates.deezerTrackId === undefined) return {};
  return {
    spotifyTrackId: sql`CASE WHEN ${songTable.deezerTrackId} IS DISTINCT FROM ${updates.deezerTrackId} THEN NULL ELSE ${songTable.spotifyTrackId} END`,
  };
}

function movesColumn(column: AnyColumn, written: string | null | undefined): SQL | undefined {
  return written === undefined ? undefined : sql`${column} IS DISTINCT FROM ${written}`;
}

function dateOfTheStoredSpotifyAnswer(encoded: SongUpdateEncoded): {
  readonly spotifyCheckedAt?: SQL;
} {
  const isAnswerOutdated = or(
    movesColumn(songTable.deezerTrackId, encoded.deezerTrackId),
    movesColumn(songTable.isrcs, encoded.isrcs),
    encoded.spotifyTrackId === null ? isNotNull(songTable.spotifyTrackId) : undefined,
  );
  if (encoded.spotifyCheckedAt !== undefined || isAnswerOutdated === undefined) return {};
  return {
    spotifyCheckedAt: sql`CASE WHEN ${isAnswerOutdated} THEN NULL ELSE ${songTable.spotifyCheckedAt} END`,
  };
}

export async function updateSong(id: string, updates: SongPersistedShape): Promise<SongRow | null> {
  const encoded = encodeUpdate(updates);
  const [row] = await getDatabase()
    .update(songTable)
    .set({
      ...encoded,
      ...spotifyTrackOfTheStoredDeezerTrack(updates),
      ...dateOfTheStoredSpotifyAnswer(encoded),
    })
    .where(eq(songTable.id, id))
    .returning(PROJECTION);
  return row === undefined ? null : rowToSong(row);
}

export async function didClaimSongWithin(
  executor: DatabaseExecutor,
  songId: string,
): Promise<boolean> {
  const claimed = await executor
    .update(songTable)
    .set({ title: sql`${songTable.title}` })
    .where(eq(songTable.id, songId))
    .returning({ id: songTable.id });
  return claimed.length > 0;
}

export interface SongDeletion {
  readonly outcome: DeletionOutcome;
  readonly takeObjectKeys: readonly string[];
}

export async function deleteSongWithCascade(id: string): Promise<SongDeletion> {
  return await runInOneSongTransaction(async (transaction) => {
    const deleted = await transaction
      .delete(songTable)
      .where(eq(songTable.id, id))
      .returning({ id: songTable.id });
    await transaction.delete(masteryOverrideTable).where(eq(masteryOverrideTable.songId, id));
    await deleteScoreHistoryOfDeletedSong(transaction, id);
    await transaction.delete(setlistEntryTable).where(eq(setlistEntryTable.songId, id));
    await deleteVotesOfDeletedSong(transaction, id);
    await detachTasksOfSongBeingDeleted(transaction, id);
    await transaction
      .update(compositionTable)
      .set({ songId: null })
      .where(eq(compositionTable.songId, id));
    const takeObjectKeys = await deleteTakesOfDeletedSong(transaction, id);
    return { outcome: selectDeletionOutcome(deleted.length), takeObjectKeys };
  });
}
