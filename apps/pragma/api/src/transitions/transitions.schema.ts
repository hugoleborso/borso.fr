import { TRANSITION_COMMENT_MAX_LENGTH } from '@domain/input-limits.core';
import { pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { seenValuesSchema } from '@borso/shared/persistence/database/seen-change';

// @FollowsBlueprint schema-table-and-input
export const transitionCommentTable = pgTable(
  'transition_comment',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    songAId: uuid('song_a_id').notNull(),
    songBId: uuid('song_b_id').notNull(),
    comment: text('comment').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('transition_comment_ordered_pair').on(table.songAId, table.songBId)],
);

export const transitionPairParamSchema = z.object({
  a: z.guid(),
  b: z.guid(),
});

export const transitionCommentBodySchema = z.object({
  comment: z.string().trim().min(1).max(TRANSITION_COMMENT_MAX_LENGTH),
  seen: seenValuesSchema.optional(),
});
