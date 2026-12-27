import { integer, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { storedInstantSchema } from '../helpers/validation/stored-value.schema';
import { SLUG_CHARACTERS_PATTERN } from '@domain/edition-limits.core';
import { MAXIMUM_STATION_ID_LENGTH } from '@domain/registration-limits.core';
import { editionSlugSchema } from '../edition/edition.schema';
import { runnerSlugSchema } from '../runner/runner.schema';

export const PASSAGE_SOURCES = ['volunteer', 'qr', 'nfc', 'gps', 'admin'] as const;

export type PassageSource = (typeof PASSAGE_SOURCES)[number];

export interface StationPassage {
  readonly editionSlug: string;
  readonly runnerSlug: string;
  readonly loopIndex: number;
  readonly stationId: string;
  readonly passedAt: Date;
  readonly source: PassageSource;
}

const instant = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

// @FollowsBlueprint schema-dsql-constraints
export const stationPassagesTable = pgTable(
  'station_passages',
  {
    editionSlug: text('edition_slug').notNull(),
    runnerSlug: text('runner_slug').notNull(),
    loopIndex: integer('loop_index').notNull(),
    stationId: text('station_id').notNull(),
    passedAt: instant('passed_at').notNull(),
    source: text('source').notNull(),
    recordedByAccountId: text('recorded_by_account_id'),
    createdAt: instant('created_at').notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.editionSlug, table.runnerSlug, table.loopIndex, table.stationId],
    }),
  ],
);

const stationIdSchema = z
  .string()
  .min(1)
  .max(MAXIMUM_STATION_ID_LENGTH)
  .regex(SLUG_CHARACTERS_PATTERN);

export const passageKeySchema = z.object({
  editionSlug: editionSlugSchema,
  runnerSlug: runnerSlugSchema,
  loopIndex: z.int32().positive(),
  stationId: stationIdSchema,
});

export const recordPassageInputSchema = passageKeySchema.extend({
  passedAt: storedInstantSchema.optional(),
});

export const editionPassagesParamSchema = z.object({ editionSlug: editionSlugSchema });

export type PassageKey = z.infer<typeof passageKeySchema>;

export type RecordPassageInput = z.infer<typeof recordPassageInputSchema>;

export function narrowPassageSource(raw: string): PassageSource {
  return PASSAGE_SOURCES.find((source) => source === raw) ?? 'admin';
}
