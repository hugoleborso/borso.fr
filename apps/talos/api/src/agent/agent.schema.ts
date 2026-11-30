import { isoDateSchema } from '@domain/todo.core';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { rejectInvalidInput } from '../helpers/validation/invalid-input.hook';
import { CONTEXT_SECTION_NAMES, DEFAULT_CONTEXT_BUDGET_BYTES } from '../memory/memory-context.core';
import {
  changeOperationSchema,
  changeRequestSchema,
  TODO_LIST_NAMES,
} from '../memory/memory-changes.schema';
import { describeOperationCatalogue } from '../memory/operation-catalogue.core';
import { SKILL_SLUG_PREFIX } from '../memory/skills.core';

const MAXIMUM_SEARCH_RESULTS = 50;
const DEFAULT_SEARCH_RESULTS = 20;
const MAXIMUM_GRAPH_DEPTH = 3;
const MAXIMUM_CONTEXT_BUDGET_BYTES = 2_000_000;
const MAXIMUM_QUERY_LENGTH = 20_000;
const MAXIMUM_SHORT_TEXT_LENGTH = 500;
const MAXIMUM_LONG_TEXT_BYTES = 1_048_576;
const MAXIMUM_SLUG_LENGTH = 500;
const slugSchema = z.string().min(1).max(MAXIMUM_SLUG_LENGTH);

// @FollowsBlueprint schema-input-only
export const contextQuerySchema = z.object({
  budget: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAXIMUM_CONTEXT_BUDGET_BYTES)
    .default(DEFAULT_CONTEXT_BUDGET_BYTES),
});

export const contextSectionInputSchema = z.object({ section: z.enum(CONTEXT_SECTION_NAMES) });

export const slugQuerySchema = z.object({ slug: slugSchema });

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1).max(500),
  limit: z.coerce.number().int().min(1).max(MAXIMUM_SEARCH_RESULTS).default(DEFAULT_SEARCH_RESULTS),
});

export const neighboursQuerySchema = z.object({
  slug: slugSchema,
  date: isoDateSchema.optional(),
  depth: z.coerce.number().int().min(1).max(MAXIMUM_GRAPH_DEPTH).default(1),
});

export const pathQuerySchema = z.object({
  from: slugSchema,
  to: slugSchema,
  date: isoDateSchema.optional(),
});

export const sqlBodySchema = z.object({ query: z.string().min(1).max(MAXIMUM_QUERY_LENGTH) });

export const stateQuerySchema = z.object({ key: z.string().min(1).max(500) });

const shortTextSchema = z.string().trim().min(1).max(MAXIMUM_SHORT_TEXT_LENGTH);
const longTextSchema = z.string().max(MAXIMUM_LONG_TEXT_BYTES);

export const assistantChangeRequestSchema = changeRequestSchema.extend({
  operations: changeRequestSchema.shape.operations.describe(
    describeOperationCatalogue(changeOperationSchema),
  ),
});

export const searchToolInputSchema = z.object({
  query: searchQuerySchema.shape.q,
  limit: searchQuerySchema.shape.limit,
});

export const skillInputSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(MAXIMUM_SLUG_LENGTH - SKILL_SLUG_PREFIX.length),
});

export const frictionInputSchema = z.object({
  what: shortTextSchema,
  cause: shortTextSchema,
  culprit: shortTextSchema,
});

export const todoInputSchema = z.object({
  text: shortTextSchema,
  list: z.enum(TODO_LIST_NAMES).optional(),
  dueDate: isoDateSchema.optional(),
});

export const completeTodoInputSchema = z.object({ id: shortTextSchema });

export const journalEntryInputSchema = z.object({
  heading: shortTextSchema,
  markdown: longTextSchema,
});

export const draftInputSchema = z.object({
  channel: shortTextSchema,
  recipients: z.string().trim().max(MAXIMUM_SHORT_TEXT_LENGTH),
  subject: shortTextSchema.optional(),
  body: longTextSchema,
});

export const contextQueryValidator = zValidator('query', contextQuerySchema, rejectInvalidInput);
export const slugQueryValidator = zValidator('query', slugQuerySchema, rejectInvalidInput);
export const searchQueryValidator = zValidator('query', searchQuerySchema, rejectInvalidInput);
export const neighboursQueryValidator = zValidator(
  'query',
  neighboursQuerySchema,
  rejectInvalidInput,
);
export const pathQueryValidator = zValidator('query', pathQuerySchema, rejectInvalidInput);
export const sqlBodyValidator = zValidator('json', sqlBodySchema, rejectInvalidInput);
export const stateQueryValidator = zValidator('query', stateQuerySchema, rejectInvalidInput);
export const changeRequestValidator = zValidator('json', changeRequestSchema, rejectInvalidInput);
