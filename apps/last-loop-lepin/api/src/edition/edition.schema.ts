import { integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import {
  DEFAULT_INTERVAL_MINUTES,
  EDITION_ENDS_BEFORE_START_REASON,
  isEditionScheduleOrdered,
  MAXIMUM_EDITION_NAME_LENGTH,
  MAXIMUM_EDITION_SLUG_LENGTH,
  MAXIMUM_INTERVAL_MINUTES,
  MINIMUM_EDITION_SLUG_LENGTH,
  MINIMUM_INTERVAL_MINUTES,
  SLUG_CHARACTERS_PATTERN,
} from '@domain/edition-limits.core';
import { storedInstantSchema, storedTextSchema } from '../helpers/validation/stored-value.schema';
import { isMonotonicZeroToOne } from './edition.schema.utils';
import type { EditionStatus, GpxMetadata } from './edition.types';

const latLngSchema = z.object({ lat: z.number(), lng: z.number() });

const pointTimeFractionsSchema = z.array(z.number()).refine(isMonotonicZeroToOne, {
  message: 'pointTimeFractions must be strictly monotonic, start at 0 and end at 1',
});

const pointElevationsSchema = z.array(z.number());

const trackJsonSchema = z
  .object({
    points: z.array(latLngSchema),
    pointTimeFractions: pointTimeFractionsSchema.optional(),
    pointElevations: pointElevationsSchema.optional(),
  })
  .refine(
    (trackJson) =>
      trackJson.pointTimeFractions === undefined ||
      trackJson.pointTimeFractions.length === trackJson.points.length,
    { message: 'pointTimeFractions.length must match points.length' },
  )
  .refine(
    (trackJson) =>
      trackJson.pointElevations === undefined ||
      trackJson.pointElevations.length === trackJson.points.length,
    { message: 'pointElevations.length must match points.length' },
  );

export const gpxMetadataSchema: z.ZodType<GpxMetadata> = z.object({
  distanceMeters: z.number(),
  elevationGainMeters: z.number(),
  trackJson: trackJsonSchema,
  startLatLng: latLngSchema,
});

const editionStatusValues: ReadonlySet<string> = new Set(['setup', 'live', 'finished']);

export function isEditionStatus(value: unknown): value is EditionStatus {
  return typeof value === 'string' && editionStatusValues.has(value);
}

// @FollowsBlueprint schema-dsql-constraints
export const editionsTable = pgTable('editions', {
  slug: text('slug').primaryKey(),
  displayName: text('display_name').notNull(),
  startsAt: timestamp('starts_at', { withTimezone: true, mode: 'date' }).notNull(),
  endsAt: timestamp('ends_at', { withTimezone: true, mode: 'date' }).notNull(),
  sunriseAt: timestamp('sunrise_at', { withTimezone: true, mode: 'date' }).notNull(),
  sunsetAt: timestamp('sunset_at', { withTimezone: true, mode: 'date' }).notNull(),
  intervalMinutes: integer('interval_min').notNull().default(DEFAULT_INTERVAL_MINUTES),
  gpx: text('gpx').notNull(),
  status: text('status').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
});

/**
 * @Blueprint schema-shared-slug
 * @BlueprintName Shared Slug Schema
 * @BlueprintUsage Use for an identifier several slices validate, so the owning slice declares the rule once and the others import it.
 * @BlueprintDescription Declares the edition slug's length and character rules as one exported Zod schema in the slice that owns the table, which `punch.schema.ts` and `runner.schema.ts` then import instead of restating the regular expression.
 */
export const editionSlugSchema = z
  .string()
  .min(MINIMUM_EDITION_SLUG_LENGTH)
  .max(MAXIMUM_EDITION_SLUG_LENGTH)
  .regex(SLUG_CHARACTERS_PATTERN, 'lowercase letters, digits and dashes only');

const editionFieldsSchema = z.object({
  slug: editionSlugSchema,
  displayName: storedTextSchema.min(1).max(MAXIMUM_EDITION_NAME_LENGTH),
  startsAt: storedInstantSchema,
  endsAt: storedInstantSchema,
  intervalMinutes: z
    .number()
    .int()
    .min(MINIMUM_INTERVAL_MINUTES)
    .max(MAXIMUM_INTERVAL_MINUTES)
    .optional(),
  gpxXml: z.string().min(1),
});

export const createEditionInputSchema = editionFieldsSchema
  .refine(
    ({ startsAt, endsAt }) => isEditionScheduleOrdered(new Date(startsAt), new Date(endsAt)),
    { path: ['endsAt'], message: EDITION_ENDS_BEFORE_START_REASON },
  )
  .brand<'OrderedSchedule'>();

export type CreateEditionInput = z.infer<typeof createEditionInputSchema>;

const DATES_CHECKED_ONCE_MERGED = {
  inAnyOrder: {
    'replaceSetupEdition checks the dates once merged with the saved ones': ['startsAt', 'endsAt'],
  },
};

export const updateEditionInputSchema = editionFieldsSchema
  .omit({ slug: true })
  .extend({
    gpxXml: z.string().min(1).optional(),
    seen: editionFieldsSchema
      .omit({ slug: true, gpxXml: true })
      .required({ intervalMinutes: true })
      .extend({
        trackDigest: z.number(),
      })
      .meta(DATES_CHECKED_ONCE_MERGED),
  })
  .meta(DATES_CHECKED_ONCE_MERGED);

export type UpdateEditionInput = z.infer<typeof updateEditionInputSchema>;

export const editionStatusUpdateSchema = z.object({
  status: z.enum(['setup', 'live', 'finished']),
});
