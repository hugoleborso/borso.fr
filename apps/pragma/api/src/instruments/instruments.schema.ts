import { INSTRUMENT_NAME_MAX_LENGTH } from '@domain/input-limits.core';
import { boolean, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { seenValuesSchema } from '@borso/shared/persistence/database/seen-change';
import { INSTRUMENT_FAMILIES, INSTRUMENT_ICONS } from '@domain/instrument.core';

export const instrumentTable = pgTable('instrument', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  isHarmonic: boolean('is_harmonic').notNull().default(false),
  family: text('family'),
  icon: text('icon'),
  position: integer('position'),
});

const INSTRUMENT_POSITION_MAX = 999;

const instrumentNameSchema = z.string().trim().min(1).max(INSTRUMENT_NAME_MAX_LENGTH);

export const instrumentFamilySchema = z.enum(INSTRUMENT_FAMILIES);

export const instrumentIconSchema = z.enum(INSTRUMENT_ICONS);

export const instrumentPositionSchema = z.number().int().min(0).max(INSTRUMENT_POSITION_MAX);

export const createInstrumentSchema = z.object({
  id: z.guid().optional(),
  name: instrumentNameSchema,
  family: instrumentFamilySchema,
  icon: instrumentIconSchema.optional(),
  position: instrumentPositionSchema.optional(),
});

export const updateInstrumentSchema = z.object({
  name: instrumentNameSchema.optional(),
  family: instrumentFamilySchema.optional(),
  icon: instrumentIconSchema.optional(),
  position: instrumentPositionSchema.optional(),
  seen: seenValuesSchema.optional(),
});

export const instrumentOrderSchema = z.object({
  instrumentIds: z.array(z.guid()),
  instrumentIdsSeen: z.array(z.guid()).optional(),
});

export const instrumentIdParamSchema = z.object({ id: z.guid() });
