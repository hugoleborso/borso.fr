import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { ROUTINE_TRIGGERS } from '../helpers/routine/routine-fire.core';

// @FollowsBlueprint schema-table-and-input
export const routineRunTable = pgTable('routine_run', {
  id: uuid('id').primaryKey(),
  firedAt: timestamp('fired_at', { withTimezone: true, mode: 'date' }).notNull(),
  trigger: text('trigger', { enum: ROUTINE_TRIGGERS }).notNull(),
  subject: text('subject').notNull(),
  sessionUrl: text('session_url'),
});

export const MAXIMUM_INSTRUCTION_LENGTH = 4_000;
const NUL_CHARACTER = String.fromCodePoint(0);

export const startSessionInputSchema = z.object({
  instruction: z
    .string()
    .trim()
    .min(1)
    .max(MAXIMUM_INSTRUCTION_LENGTH)
    .refine((instruction) => !instruction.includes(NUL_CHARACTER)),
});

export const followSessionInputSchema = z.object({ id: z.uuid() });
