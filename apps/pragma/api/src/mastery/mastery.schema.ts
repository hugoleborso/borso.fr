import { MASTERY_SCORE_MAX, MASTERY_SCORE_MIN } from '@domain/input-limits.core';
import { integer, pgTable, primaryKey, timestamp, uuid } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { seenValuesSchema } from '@borso/shared/persistence/database/seen-change';

// @FollowsBlueprint schema-table-and-input
export const masteryDefaultTable = pgTable(
  'mastery_default',
  {
    memberId: uuid('member_id').notNull(),
    instrumentId: uuid('instrument_id').notNull(),
    score: integer('score').notNull(),
  },
  (table) => [primaryKey({ columns: [table.memberId, table.instrumentId] })],
);

export const masteryOverrideTable = pgTable(
  'mastery_override',
  {
    memberId: uuid('member_id').notNull(),
    instrumentId: uuid('instrument_id').notNull(),
    songId: uuid('song_id').notNull(),
    score: integer('score').notNull(),
  },
  (table) => [primaryKey({ columns: [table.memberId, table.instrumentId, table.songId] })],
);

export const masteryScoreChangeTable = pgTable('mastery_score_change', {
  id: uuid('id').primaryKey().defaultRandom(),
  memberId: uuid('member_id').notNull(),
  instrumentId: uuid('instrument_id').notNull(),
  songId: uuid('song_id').notNull(),
  score: integer('score').notNull(),
  changedAt: timestamp('changed_at', { withTimezone: true, mode: 'date' }).notNull(),
});

export const masteryScoreSchema = z.number().int().min(MASTERY_SCORE_MIN).max(MASTERY_SCORE_MAX);

export const masteryDefaultRowSchema = z.object({
  memberId: z.guid(),
  instrumentId: z.guid(),
  score: masteryScoreSchema,
  seen: seenValuesSchema.optional(),
});

export const masteryOverrideRowSchema = z.object({
  memberId: z.guid(),
  instrumentId: z.guid(),
  songId: z.guid(),
  score: masteryScoreSchema,
  seen: seenValuesSchema.optional(),
});

export const masteryDefaultPathSchema = z.object({
  memberId: z.guid(),
  instrumentId: z.guid(),
});

export const masteryOverridePathSchema = masteryDefaultPathSchema.extend({
  songId: z.guid(),
});

export const masterySongIdParamSchema = z.object({ songId: z.guid() });
