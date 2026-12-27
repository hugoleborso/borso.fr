import {
  MAX_POINTS_PER_SONG,
  SETLIST_STATUSES,
  TARGET_SONG_COUNT_MAX,
  TARGET_SONG_COUNT_MIN,
} from '@domain/setlist-vote.core';
import {
  CAPO_MAX,
  CAPO_MIN,
  ENERGY_MAX,
  ENERGY_MIN,
  KEY_OVERRIDE_MAX_LENGTH,
  SETLIST_BREAK_LABEL_MAX_LENGTH,
  SETLIST_ENTRY_NOTES_MAX_LENGTH,
  SETLIST_NAME_MAX_LENGTH,
} from '@domain/input-limits.core';
import { integer, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { seenValuesSchema } from '@borso/shared/persistence/database/seen-change';
import { namedLineupSchema, referenceSchema } from '../mcp/tool-input.schema';
import { normalizeLineup, type StoredLineupValue } from '@domain/lineup.core';
import { hasNoDuplicate, isEveryEntryNamed } from './setlists.schema.utils';

export const SETLIST_KINDS = ['manual', 'audience_choice'] as const;

export type SetlistKind = (typeof SETLIST_KINDS)[number];

export const DEFAULT_SETLIST_KIND: SetlistKind = 'manual';
export const AUDIENCE_CHOICE_SETLIST_KIND: SetlistKind = 'audience_choice';
export const AUDIENCE_CHOICE_SETLIST_NAME = 'Audience choice';

// @FollowsBlueprint schema-table-and-input
export const setlistTable = pgTable('setlist_sheet', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull().default(''),
  kind: text('kind'),
  status: text('status'),
  targetSongCount: integer('target_song_count'),
  spotifyPlaylistId: text('spotify_playlist_id'),
  spotifyPlaylistAccountId: text('spotify_playlist_account_id'),
  spotifyPlaylistExportedAt: timestamp('spotify_playlist_exported_at', {
    withTimezone: true,
    mode: 'date',
  }),
  spotifyPlaylistClaimedAt: timestamp('spotify_playlist_claimed_at', {
    withTimezone: true,
    mode: 'date',
  }),
});

export const setlistVoteTable = pgTable(
  'setlist_vote',
  {
    setlistId: uuid('setlist_id').notNull(),
    memberId: uuid('member_id').notNull(),
    songId: uuid('song_id').notNull(),
    points: integer('points').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.setlistId, table.memberId, table.songId] })],
);

export const sessionSetlistTable = pgTable(
  'session_setlist',
  {
    sessionId: uuid('session_id').notNull(),
    setlistId: uuid('setlist_id').notNull(),
    position: integer('position').notNull(),
  },
  (table) => [primaryKey({ columns: [table.sessionId, table.setlistId] })],
);

export const setlistEntryTable = pgTable('setlist_entry', {
  id: uuid('id').primaryKey().defaultRandom(),
  setlistId: uuid('setlist_id').notNull(),
  songId: uuid('song_id').notNull(),
  position: integer('position').notNull(),
  lineupOverride: text('lineup_override'),
  energy: integer('energy'),
  keyOverride: text('key_override'),
  capo: integer('capo'),
  notes: text('notes').notNull().default(''),
});

export const setlistBreakTable = pgTable('setlist_break', {
  id: uuid('id').primaryKey().defaultRandom(),
  setlistId: uuid('setlist_id').notNull(),
  position: integer('position').notNull(),
  label: text('label').notNull().default(''),
});

const setlistBreakLabelSchema = z.string().trim().max(SETLIST_BREAK_LABEL_MAX_LENGTH);

export const setlistBreakCreateSchema = z.object({
  id: z.guid().optional(),
  afterEntryId: z.guid(),
  label: setlistBreakLabelSchema.default(''),
});

export const setlistBreakUpdateSchema = z.object({
  label: setlistBreakLabelSchema,
  seen: seenValuesSchema.optional(),
});

export const setlistBreakIdParamSchema = z.object({
  id: z.guid(),
  breakId: z.guid(),
});

export const lineupOverrideSchema = z
  .record(z.guid(), z.union([z.array(z.guid()), z.guid(), z.null()]))
  .transform((stored: Record<string, StoredLineupValue>) => normalizeLineup(stored));

const setlistEntryFieldShape = {
  songId: z.guid(),
  energy: z.number().int().min(ENERGY_MIN).max(ENERGY_MAX).nullable(),
  lineupOverride: lineupOverrideSchema.nullable(),
  keyOverride: z.string().max(KEY_OVERRIDE_MAX_LENGTH).nullable(),
  capo: z.number().int().min(CAPO_MIN).max(CAPO_MAX).nullable(),
  notes: z.string().max(SETLIST_ENTRY_NOTES_MAX_LENGTH),
};

export const setlistEntryCreateSchema = z.object({
  id: z.guid().optional(),
  index: z.number().int().min(0).optional(),
  precedingIds: z.array(z.guid()).optional(),
  ...setlistEntryFieldShape,
  energy: setlistEntryFieldShape.energy.default(null),
  lineupOverride: setlistEntryFieldShape.lineupOverride.default(null),
  keyOverride: setlistEntryFieldShape.keyOverride.default(null),
  capo: setlistEntryFieldShape.capo.default(null),
  notes: setlistEntryFieldShape.notes.default(''),
});

export const setlistEntryUpdateSchema = z
  .object({ ...setlistEntryFieldShape, seen: seenValuesSchema })
  .partial();

export const SETLIST_BATCH_ADD_MAX = 200;

export const setlistEntryBatchCreateSchema = z
  .object({
    songIds: z.array(z.guid()).min(1).max(SETLIST_BATCH_ADD_MAX).refine(hasNoDuplicate),
    entryIds: z.array(z.guid()).refine(hasNoDuplicate).optional(),
  })
  .refine(isEveryEntryNamed);

export type SetlistEntryPersistedUpdate = z.infer<typeof setlistEntryUpdateSchema>;

export const setlistReorderSchema = z.object({
  entryIds: z.array(z.guid()).min(1),
  entryIdsSeen: z.array(z.guid()).optional(),
});

export const setlistCreateSchema = z.object({
  id: z.guid().optional(),
  name: z.string().trim().max(SETLIST_NAME_MAX_LENGTH).default(''),
  sessionId: z.guid().nullable().default(null),
});

export const setlistRenameSchema = z.object({
  name: z.string().trim().max(SETLIST_NAME_MAX_LENGTH),
  seen: seenValuesSchema.optional(),
});

export const setlistSpotifyPlaylistSchema = z.object({
  name: z.string().trim().min(1).max(SETLIST_NAME_MAX_LENGTH),
});

export const setlistLinkSchema = z.object({ sessionId: z.guid() });

export const setlistVoteStatusSchema = z
  .object({
    status: z.enum(SETLIST_STATUSES).optional(),
    targetSongCount: z
      .number()
      .int()
      .min(TARGET_SONG_COUNT_MIN)
      .max(TARGET_SONG_COUNT_MAX)
      .nullable()
      .default(null),
    seen: seenValuesSchema.optional(),
  })
  .refine(({ status, targetSongCount }) => status !== undefined || targetSongCount !== null);

export const setlistVoteScoreSchema = z.object({
  points: z.number().int().min(0).max(MAX_POINTS_PER_SONG),
});

export const setlistCloseSchema = z
  .object({
    songIds: z.array(z.guid()).min(1),
    entryIds: z.array(z.guid()).refine(hasNoDuplicate).optional(),
    itemsSeen: z.array(z.looseObject({ id: z.guid() })).optional(),
  })
  .refine(isEveryEntryNamed);

export const setlistSongParamSchema = z.object({
  id: z.guid(),
  songId: z.guid(),
});

export const setlistIdParamSchema = z.object({ id: z.guid() });
export const setlistEntryIdParamSchema = z.object({
  id: z.guid(),
  entryId: z.guid(),
});
export const setlistSessionParamSchema = z.object({
  id: z.guid(),
  sessionId: z.guid(),
});
export const setlistBySessionParamSchema = z.object({ sessionId: z.guid() });

const setlistReferenceShape = { setlist: referenceSchema };
const POSITION_MAX = 500;
const SWAPPED_ENTRY_COUNT = 2;

export const setlistReferenceToolInputSchema = z.object(setlistReferenceShape);
export const setlistListToolInputSchema = z.object({ session: referenceSchema.optional() });
export const setlistSessionToolInputSchema = z.object({ session: referenceSchema });
export const setlistSaveToolInputSchema = z.object({
  setlist: referenceSchema.optional(),
  name: setlistRenameSchema.shape.name.optional(),
  session: referenceSchema.optional(),
  songs: z.array(referenceSchema).optional(),
  seen: seenValuesSchema.optional(),
});
export const setlistLinkToolInputSchema = z.object({
  ...setlistReferenceShape,
  session: referenceSchema,
  unlink: z.boolean().optional(),
});
export const setlistEntriesAddToolInputSchema = z.object({
  ...setlistReferenceShape,
  songs: z.array(referenceSchema).min(1),
});
export const setlistEntriesRemoveToolInputSchema = z.object({
  ...setlistReferenceShape,
  entries: z.array(referenceSchema).min(1),
});
export const setlistEntrySeenToolInputSchema = z
  .object(setlistEntryUpdateSchema.omit({ songId: true, lineupOverride: true, seen: true }).shape)
  .extend({ lineupOverride: namedLineupSchema.nullable().optional() });
export const setlistEntryChangeToolInputSchema = setlistEntrySeenToolInputSchema.extend({
  ...setlistReferenceShape,
  entry: referenceSchema,
  seen: seenValuesSchema.optional(),
});
export const setlistReorderReferencesToolInputSchema = z.object({
  ...setlistReferenceShape,
  order: z.array(referenceSchema).min(1).optional(),
  move: z
    .object({ entry: referenceSchema, position: z.number().int().min(1).max(POSITION_MAX) })
    .optional(),
  swap: z.array(referenceSchema).length(SWAPPED_ENTRY_COUNT).optional(),
  entryIdsSeen: z.array(referenceSchema).optional(),
});
export const setlistBreakSaveToolInputSchema = z.object({
  ...setlistReferenceShape,
  break: z.guid().optional(),
  after: referenceSchema.optional(),
  label: setlistBreakLabelSchema.optional(),
  remove: z.boolean().optional(),
  seen: seenValuesSchema.optional(),
});
