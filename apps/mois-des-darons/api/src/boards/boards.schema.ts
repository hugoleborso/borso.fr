import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { countCells } from '@domain/board-layout.core';
import { isBoardComponentAllowed } from '@domain/board-rules.core';
import {
  ADDITIVE_MEASURES,
  type BoardContent,
  COMPARISONS,
  COMPONENT_CELLS,
  CROSSING_KINDS,
  DIMENSIONS,
  MEASURES,
  SLIDER_MODES,
  TIME_DIMENSIONS,
  VERSION_OUTCOMES,
} from '@domain/board.types';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';

const THRESHOLD_STEP = 0.1;

// @FollowsBlueprint schema-dsql-constraints
export const boardTable = pgTable('board', {
  id: uuid('id').primaryKey(),
  authorId: text('author_id').notNull(),
  draft: text('draft').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
});

// @FollowsBlueprint schema-dsql-constraints
export const boardVersionTable = pgTable('board_version', {
  id: uuid('id').primaryKey(),
  boardId: uuid('board_id').notNull(),
  content: text('content').notNull(),
  submittedAt: timestamp('submitted_at', { withTimezone: true, mode: 'date' }).notNull(),
  decidedAt: timestamp('decided_at', { withTimezone: true, mode: 'date' }),
  decidedBy: text('decided_by'),
  outcome: text('outcome', { enum: VERSION_OUTCOMES }),
});

const dimensionSchema = z.enum(DIMENSIONS);
const measureSchema = z.enum(MEASURES);
const lightTextSchema = z.string().trim().max(INPUT_BOUNDS.lightTextLength.maximum);

const frame = {
  id: z.guid(),
  title: z.string().trim().max(INPUT_BOUNDS.componentTitleLength.maximum),
  cells: z.literal(COMPONENT_CELLS),
};

const slice = {
  filters: z
    .array(
      z.strictObject({
        dimension: dimensionSchema,
        values: z
          .array(
            z
              .string()
              .min(INPUT_BOUNDS.filterValueLength.minimum)
              .max(INPUT_BOUNDS.filterValueLength.maximum),
          )
          .min(INPUT_BOUNDS.filterValues.minimum)
          .max(INPUT_BOUNDS.filterValues.maximum)
          .readonly(),
      }),
    )
    .readonly(),
  slider: z.strictObject({ dimension: dimensionSchema, mode: z.enum(SLIDER_MODES) }).nullable(),
};

const seriesSettings = {
  y: measureSchema,
  color: dimensionSchema.nullable(),
  isCumulative: z.boolean(),
};

const componentSchema = z
  .discriminatedUnion('kind', [
    z.strictObject({
      ...frame,
      kind: z.literal('text'),
      text: z.string().trim().max(INPUT_BOUNDS.componentTextLength.maximum),
      isPoster: z.boolean(),
    }),
    z.strictObject({ ...frame, ...slice, kind: z.literal('number'), measure: measureSchema }),
    z.strictObject({
      ...frame,
      ...slice,
      kind: z.literal('light'),
      measure: measureSchema,
      comparison: z.enum(COMPARISONS),
      threshold: z
        .number()
        .min(INPUT_BOUNDS.lightThreshold.minimum)
        .max(INPUT_BOUNDS.lightThreshold.maximum)
        .multipleOf(THRESHOLD_STEP),
      onText: lightTextSchema,
      offText: lightTextSchema,
    }),
    z.strictObject({
      ...frame,
      ...slice,
      kind: z.literal('shares'),
      by: dimensionSchema,
      measure: z.enum(ADDITIVE_MEASURES),
    }),
    z.strictObject({
      ...frame,
      ...slice,
      ...seriesSettings,
      kind: z.literal('bars'),
      x: dimensionSchema,
    }),
    z.strictObject({
      ...frame,
      ...slice,
      ...seriesSettings,
      kind: z.literal('line'),
      x: z.enum(TIME_DIMENSIONS),
    }),
    z.strictObject({
      ...frame,
      ...slice,
      kind: z.literal('bubbles'),
      by: dimensionSchema,
      x: measureSchema,
      y: measureSchema,
      size: measureSchema,
    }),
    z.strictObject({
      ...frame,
      ...slice,
      kind: z.enum(CROSSING_KINDS),
      x: dimensionSchema,
      y: dimensionSchema,
      measure: measureSchema,
    }),
  ])
  .refine(isBoardComponentAllowed);

export const boardContentSchema = z.strictObject({
  name: z.string().trim().max(INPUT_BOUNDS.boardNameLength.maximum),
  components: z
    .array(componentSchema)
    .refine((components) => countCells(components) <= INPUT_BOUNDS.boardCells.maximum)
    .refine((components) => new Set(components.map(({ id }) => id)).size === components.length)
    .readonly(),
}) satisfies z.ZodType<BoardContent>;

export const boardProposalSchema = boardContentSchema.refine(
  ({ name, components }) =>
    name.length >= INPUT_BOUNDS.boardNameLength.minimum &&
    countCells(components) >= INPUT_BOUNDS.boardCells.minimum,
);

export const boardIdParamSchema = z.object({ id: z.guid() });

export const boardDecisionSchema = z.strictObject({ isAccepted: z.boolean() });
