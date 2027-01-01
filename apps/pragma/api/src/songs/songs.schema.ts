import {
  CHORDPRO_TEXT_MAX_LENGTH,
  ENERGY_MAX,
  ENERGY_MIN,
  SONG_CHART_LABEL_MAX_LENGTH,
  SONG_CHARTS_MAX,
  SONG_NOTE_MAX_LENGTH,
  SONG_TEXT_FIELD_MAX_LENGTH,
  SONG_TONALITY_MAX_LENGTH,
  SEARCH_QUERY_MAX_LENGTH,
} from '@domain/input-limits.core';
import { integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { seenValuesSchema } from '@borso/shared/persistence/database/seen-change';
import { masteryScoreSchema } from '../mastery/mastery.schema';
import {
  detailInputShape,
  namedLineupSchema,
  pageInputShape,
  referenceSchema,
} from '../mcp/tool-input.schema';
import { normalizeLineup, type StoredLineupValue } from '@domain/lineup.core';
import { DEFAULT_SONG_ORIGIN, SONG_ORIGINS } from '@domain/song-origin.core';
import { SONG_STATUSES } from '@domain/song-status.core';
import {
  hasBothTrackKinds,
  hasRepeatedTrack,
  nameTrackVersion,
  SOURCE_TRACKS_MAX,
} from '@domain/source-track.core';
import { normalizeChartLabel } from '@domain/chart-label.core';
import { isWithinChartsByteBudget, listEachInstrumentOnce } from './song-charts.core';

export const LINK_PROVIDERS = ['spotify', 'deezer', 'youtube', 'other'] as const;

// @FollowsBlueprint schema-table-and-input
export const songTable = pgTable(
  'song',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    artist: text('artist').notNull().default(''),
    status: text('status').notNull(),
    origin: text('origin'),
    links: text('links').notNull().default('[]'),
    chart: text('chart'),
    charts: text('charts'),
    tonalityStart: text('tonality_start'),
    tonalityEnd: text('tonality_end'),
    defaultLineup: text('default_lineup').notNull().default('{}'),
    baseEnergy: integer('base_energy'),
    deezerTrackId: text('deezer_track_id'),
    deezerAlbumId: text('deezer_album_id'),
    spotifyTrackId: text('spotify_track_id'),
    spotifyCheckedAt: timestamp('spotify_checked_at', { withTimezone: true, mode: 'date' }),
    album: text('album'),
    durationSeconds: integer('duration_seconds'),
    isrcs: text('isrcs'),
    tags: text('tags'),
    sourceTracks: text('source_tracks'),
    structureNotes: text('structure_notes'),
    gimmickNotes: text('gimmick_notes'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('song_deezer_track_id_unique').on(table.deezerTrackId)],
);

const LINK_COMMENT_MAX = 2_048;
const S3_KEY_MAX = 512;

export const songExternalLinkSchema = z.object({
  url: z.url(),
  provider: z.enum(LINK_PROVIDERS),
  comment: z.string().max(LINK_COMMENT_MAX).default(''),
});

const chordProChartShape = {
  kind: z.literal('chordpro'),
  text: z.string().min(1).max(CHORDPRO_TEXT_MAX_LENGTH),
};
const pdfChartShape = { kind: z.literal('pdf'), s3Key: z.string().min(1).max(S3_KEY_MAX) };
const imageChartShape = { kind: z.literal('image'), s3Key: z.string().min(1).max(S3_KEY_MAX) };

export const legacyChordChartSchema = z.union([
  z.object(chordProChartShape),
  z.object(pdfChartShape),
  z.object(imageChartShape),
]);

const chordChartAssignmentShape = {
  instrumentIds: z.array(z.guid()).transform(listEachInstrumentOnce),
  label: z
    .string()
    .trim()
    .max(SONG_CHART_LABEL_MAX_LENGTH)
    .nullable()
    .transform(normalizeChartLabel),
};

export const chordChartSchema = z.union([
  z.object({ ...chordProChartShape, ...chordChartAssignmentShape }),
  z.object({ ...pdfChartShape, ...chordChartAssignmentShape }),
  z.object({ ...imageChartShape, ...chordChartAssignmentShape }),
]);

export const songChordChartsRowSchema = z.array(chordChartSchema);
export const songChordChartsSchema = songChordChartsRowSchema
  .max(SONG_CHARTS_MAX)
  .refine(isWithinChartsByteBudget);

const storedLineupValueSchema = z.union([z.array(z.guid()), z.guid(), z.null()]);

export const defaultLineupSchema = z
  .record(z.guid(), storedLineupValueSchema)
  .transform((stored: Record<string, StoredLineupValue>) => normalizeLineup(stored));

const SONG_ISRC_MAX = 32;
const SONG_ISRCS_MAX = 8;
const SONG_TAG_MAX = 64;
const SONG_TAGS_MAX = 16;
const HOURS_PER_DAY = 24;
const MINUTES_PER_HOUR = 60;
const SECONDS_PER_MINUTE = 60;
const SONG_DURATION_MAX_SECONDS = HOURS_PER_DAY * MINUTES_PER_HOUR * SECONDS_PER_MINUTE;
const SONG_LINKS_MAX = 16;

const durationSecondsSchema = z.number().int().min(0).max(SONG_DURATION_MAX_SECONDS).nullable();
const isrcsSchema = z.array(z.string().max(SONG_ISRC_MAX)).max(SONG_ISRCS_MAX);

const sourceTrackInputSchema = z.object({
  deezerTrackId: z.string().min(1).max(SONG_TEXT_FIELD_MAX_LENGTH),
  deezerAlbumId: z.string().max(SONG_TEXT_FIELD_MAX_LENGTH).nullable(),
  title: z.string().trim().min(1).max(SONG_TEXT_FIELD_MAX_LENGTH),
  artist: z.string().trim().max(SONG_TEXT_FIELD_MAX_LENGTH),
  durationSeconds: durationSecondsSchema,
  isrcs: isrcsSchema,
});

const sourceTrackHitSchema = sourceTrackInputSchema
  .extend({
    deezerAlbumId: sourceTrackInputSchema.shape.deezerAlbumId.default(null),
    artist: sourceTrackInputSchema.shape.artist.default(''),
    durationSeconds: sourceTrackInputSchema.shape.durationSeconds.default(null),
    isrcs: sourceTrackInputSchema.shape.isrcs.default([]),
    titleVersion: z.string().trim().nullable().default(null),
  })
  .transform(({ titleVersion, ...track }) => ({
    ...track,
    title: nameTrackVersion(track.title, titleVersion),
  }));
export const sourceTrackHitsSchema = z.array(sourceTrackHitSchema);

const sourceTrackToolInputSchema = z.looseObject({ deezerTrackId: z.string() });
export type SourceTrackToolInput = z.infer<typeof sourceTrackToolInputSchema>;

function listOfSourceTracks<
  Track extends typeof sourceTrackInputSchema | typeof sourceTrackToolInputSchema,
>(trackSchema: Track) {
  return z
    .array(trackSchema)
    .max(SOURCE_TRACKS_MAX)
    .refine((tracks) => !hasRepeatedTrack(tracks), 'a song names each source track once');
}

const songFieldShape = {
  title: z.string().trim().min(1).max(SONG_TEXT_FIELD_MAX_LENGTH),
  artist: z.string().trim().max(SONG_TEXT_FIELD_MAX_LENGTH),
  status: z.enum(SONG_STATUSES),
  origin: z.enum(SONG_ORIGINS),
  links: z.array(songExternalLinkSchema).max(SONG_LINKS_MAX),
  charts: songChordChartsSchema,
  tonalityStart: z.string().max(SONG_TONALITY_MAX_LENGTH).nullable(),
  tonalityEnd: z.string().max(SONG_TONALITY_MAX_LENGTH).nullable(),
  defaultLineup: defaultLineupSchema,
  baseEnergy: z.number().int().min(ENERGY_MIN).max(ENERGY_MAX).nullable(),
  deezerTrackId: z.string().max(SONG_TEXT_FIELD_MAX_LENGTH).nullable(),
  deezerAlbumId: z.string().max(SONG_TEXT_FIELD_MAX_LENGTH).nullable(),
  spotifyTrackId: z.string().max(SONG_TEXT_FIELD_MAX_LENGTH).nullable(),
  album: z.string().max(SONG_TEXT_FIELD_MAX_LENGTH).nullable(),
  durationSeconds: durationSecondsSchema,
  isrcs: isrcsSchema,
  tags: z.array(z.string().max(SONG_TAG_MAX)).max(SONG_TAGS_MAX),
  sourceTracks: listOfSourceTracks(sourceTrackInputSchema),
  structureNotes: z.string().max(SONG_NOTE_MAX_LENGTH),
  gimmickNotes: z.string().max(SONG_NOTE_MAX_LENGTH),
  notes: z.string().max(SONG_NOTE_MAX_LENGTH),
};

const KEYS_IN_ANY_ORDER = {
  inAnyOrder: { 'a song ends in any key': ['tonalityStart', 'tonalityEnd'] },
};

const songBaseSchema = z.object({
  ...songFieldShape,
  artist: songFieldShape.artist.default(''),
  origin: songFieldShape.origin.default(DEFAULT_SONG_ORIGIN),
  links: songFieldShape.links.default([]),
  charts: songFieldShape.charts.default([]),
  tonalityStart: songFieldShape.tonalityStart.default(null),
  tonalityEnd: songFieldShape.tonalityEnd.default(null),
  defaultLineup: songFieldShape.defaultLineup.default({}),
  baseEnergy: songFieldShape.baseEnergy.default(null),
  deezerTrackId: songFieldShape.deezerTrackId.default(null),
  deezerAlbumId: songFieldShape.deezerAlbumId.default(null),
  spotifyTrackId: songFieldShape.spotifyTrackId.default(null),
  album: songFieldShape.album.default(null),
  durationSeconds: songFieldShape.durationSeconds.default(null),
  isrcs: songFieldShape.isrcs.default([]),
  tags: songFieldShape.tags.default([]),
  sourceTracks: songFieldShape.sourceTracks.default([]),
  structureNotes: songFieldShape.structureNotes.default(''),
  gimmickNotes: songFieldShape.gimmickNotes.default(''),
  notes: songFieldShape.notes.default(''),
});

interface TrackKindsOfSave {
  readonly deezerTrackId?: string | null | undefined;
  readonly sourceTracks?: readonly unknown[] | undefined;
}

function isOneTrackKind({ deezerTrackId = null, sourceTracks = [] }: TrackKindsOfSave): boolean {
  return !hasBothTrackKinds({ deezerTrackId, sourceTracks });
}

const BOTH_TRACK_KINDS_REFUSAL = {
  path: ['sourceTracks'],
  message: 'a song holds source tracks or its own Deezer track, never both',
};

const sourceTracksSeenSchema = z.array(z.string()).max(SOURCE_TRACKS_MAX);

const songUpdateFieldsSchema = z
  .object({ ...songFieldShape, sourceTracksSeen: sourceTracksSeenSchema, seen: seenValuesSchema })
  .partial()
  .meta(KEYS_IN_ANY_ORDER);

export const songCreateInputSchema = songBaseSchema
  .extend({ id: z.guid().optional() })
  .meta(KEYS_IN_ANY_ORDER)
  .refine(isOneTrackKind, BOTH_TRACK_KINDS_REFUSAL);
export const songUpdateInputSchema = songUpdateFieldsSchema.refine(
  isOneTrackKind,
  BOTH_TRACK_KINDS_REFUSAL,
);
export const songIdParamSchema = z.object({ id: z.guid() });
export const songReferenceToolInputSchema = z.object({ song: referenceSchema });
export const songReadToolInputSchema = songReferenceToolInputSchema.extend(detailInputShape);
export const songFindToolInputSchema = z.object({
  query: z.string().max(SONG_TEXT_FIELD_MAX_LENGTH).optional(),
  status: z.enum(SONG_STATUSES).optional(),
  ...pageInputShape,
});
export const songCreateFieldsSchema = songBaseSchema
  .omit({
    defaultLineup: true,
    charts: true,
    sourceTracks: true,
  })
  .meta(KEYS_IN_ANY_ORDER);
export const songMasteryToolInputSchema = songReferenceToolInputSchema.extend({
  member: referenceSchema,
  instrument: referenceSchema,
  score: masteryScoreSchema.nullable(),
  seen: seenValuesSchema.optional(),
});
const chartToolAssignmentShape = {
  instruments: z.array(referenceSchema).optional(),
  label: z.string().max(SONG_CHART_LABEL_MAX_LENGTH).nullable().optional(),
};
export const songChartToolInputSchema = z.union([
  z.object({ ...chordProChartShape, ...chartToolAssignmentShape }),
  z.object({ ...pdfChartShape, ...chartToolAssignmentShape }),
  z.object({ ...imageChartShape, ...chartToolAssignmentShape }),
]);
export const songSeenToolInputSchema = z
  .object(
    songUpdateFieldsSchema.omit({
      defaultLineup: true,
      charts: true,
      sourceTracks: true,
      sourceTracksSeen: true,
      seen: true,
    }).shape,
  )
  .extend({
    defaultLineup: namedLineupSchema.optional(),
    charts: z.array(songChartToolInputSchema).max(SONG_CHARTS_MAX).optional(),
  })
  .meta(KEYS_IN_ANY_ORDER);
export const songSaveToolInputSchema = songSeenToolInputSchema
  .extend({
    song: referenceSchema.optional(),
    sourceTracks: listOfSourceTracks(sourceTrackToolInputSchema).optional(),
    sourceTracksSeen: z.array(z.string()).optional(),
    seen: seenValuesSchema.optional(),
  })
  .meta(KEYS_IN_ANY_ORDER)
  .refine(isOneTrackKind, BOTH_TRACK_KINDS_REFUSAL);
export const externalSearchQuerySchema = z.object({
  q: z.string().min(1).max(SEARCH_QUERY_MAX_LENGTH),
});

export const songLinksRowSchema = z.array(songExternalLinkSchema);
export const songIsrcsRowSchema = z.array(z.string().max(SONG_ISRC_MAX));
export const songTagsRowSchema = z.array(z.string().max(SONG_TAG_MAX));
export const songSourceTracksRowSchema = z.array(
  z.object({
    deezerTrackId: z.string(),
    deezerAlbumId: z.string().nullable(),
    title: z.string(),
    artist: z.string(),
    durationSeconds: z.number().nullable(),
    isrcs: z.array(z.string()),
    spotifyTrackId: z.string().nullable(),
    spotifyCheckedAt: z.string().nullable(),
  }),
);
