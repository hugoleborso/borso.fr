import { integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { z } from 'zod';

// @FollowsBlueprint schema-table-and-input
export const spotifyConnectionTable = pgTable('spotify_connection', {
  id: integer('id').primaryKey(),
  accountId: text('account_id').notNull(),
  accountName: text('account_name'),
  refreshToken: text('refresh_token').notNull(),
  authorizedAt: timestamp('authorized_at', { withTimezone: true, mode: 'date' }).notNull(),
  refusedAt: timestamp('refused_at', { withTimezone: true, mode: 'date' }),
});

const CALLBACK_PARAMETER_MAX_LENGTH = 2_048;
const callbackParameterSchema = z.string().min(1).max(CALLBACK_PARAMETER_MAX_LENGTH);

export const spotifyCallbackQuerySchema = z.union([
  z.object({ code: callbackParameterSchema, state: callbackParameterSchema }),
  z.object({ error: callbackParameterSchema, state: callbackParameterSchema }),
]);
