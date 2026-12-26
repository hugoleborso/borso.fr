import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { SourceTrack } from '@domain/source-track.core';
import { resolveSongOrigin, type SongOrigin } from '@domain/song-origin.core';
import { SONG_STATUSES, type SongStatus } from '@domain/song-status.core';
import type { DatabaseExecutor } from '../database/client';
import { parseJsonOrNull } from '../helpers/json/json.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { resolveSongCharts } from './song-charts.core';
import {
  type chordChartSchema,
  defaultLineupSchema,
  legacyChordChartSchema,
  songChordChartsRowSchema,
  type songExternalLinkSchema,
  songIsrcsRowSchema,
  songLinksRowSchema,
  songSourceTracksRowSchema,
  songTable,
  songTagsRowSchema,
} from './songs.schema';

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
  sourceTracks: SourceTrack[];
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
export const SONG_PROJECTION = {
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
  sourceTracks: songTable.sourceTracks,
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

function readSourceTracks(row: Pick<SongTableRow, 'id' | 'sourceTracks'>): SourceTrack[] {
  if (row.sourceTracks === null) return [];
  const stored = songSourceTracksRowSchema.safeParse(parseJsonOrNull(row.sourceTracks));
  if (stored.success) return stored.data;
  addWideEventFields({ 'song.source_tracks_unread': row.id });
  return [];
}

/**
 * @Blueprint repository-json-column
 * @BlueprintName Repository Json Column Boundary
 * @BlueprintUsage Use for a column holding json as text, which is what Aurora DSQL forces because it has no jsonb type.
 * @BlueprintDescription Decodes every text-encoded column in one place: `JSON.parse` into a value annotated `unknown`, then a Zod schema that narrows it, which is why no type assertion is needed. `encodeInsert` and `encodeUpdate` are the matching write side, so only this file knows how a column is encoded.
 */
export function rowToSong(row: SongTableRow): SongRow {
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
    sourceTracks: readSourceTracks(row),
    structureNotes: row.structureNotes ?? '',
    gimmickNotes: row.gimmickNotes ?? '',
    notes: row.notes ?? '',
    createdAt: row.createdAt,
  };
}

type SongInsertEncoded = typeof songTable.$inferInsert;

export function encodeInsert(values: SongInsertShape): SongInsertEncoded {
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
    sourceTracks: JSON.stringify(values.sourceTracks),
    structureNotes: values.structureNotes,
    gimmickNotes: values.gimmickNotes,
    notes: values.notes,
  };
}

export type SongUpdateEncoded = Partial<SongInsertEncoded>;

export function encodeUpdate(updates: SongPersistedShape): SongUpdateEncoded {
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
  if (updates.sourceTracks !== undefined)
    encoded.sourceTracks = JSON.stringify(updates.sourceTracks);
  if ('structureNotes' in updates) encoded.structureNotes = updates.structureNotes;
  if ('gimmickNotes' in updates) encoded.gimmickNotes = updates.gimmickNotes;
  if ('notes' in updates) encoded.notes = updates.notes;
  return encoded;
}

// @FollowsBlueprint repository-query
export async function findSongByIdWithin(
  executor: DatabaseExecutor,
  id: string,
): Promise<SongRow | null> {
  const rows = await executor
    .select(SONG_PROJECTION)
    .from(songTable)
    .where(eq(songTable.id, id))
    .limit(1);
  const row = rows[0];
  return row === undefined ? null : rowToSong(row);
}
