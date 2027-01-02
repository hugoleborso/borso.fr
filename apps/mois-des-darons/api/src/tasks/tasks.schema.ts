import { integer, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import type { TaskStatus, Vote } from '@domain/competition.types';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { TASK_LIMITS } from '@domain/task-limit.core';

const TASK_STATUSES = [
  'voting',
  'adopted',
  'discarded',
] as const satisfies readonly TaskStatus['kind'][];
const VOTE_KINDS = ['points', 'refusal'] as const satisfies readonly Vote['kind'][];
const NO_DETAIL = '';

// @FollowsBlueprint schema-dsql-constraints
export const taskTable = pgTable('task', {
  id: uuid('id').primaryKey(),
  title: text('title').notNull(),
  detail: text('detail'),
  limit: text('limit_kind', { enum: TASK_LIMITS }).notNull(),
  proposedBy: text('proposed_by').notNull(),
  submittedAt: timestamp('submitted_at', { withTimezone: true, mode: 'date' }).notNull(),
  firstPointsAt: timestamp('first_points_at', { withTimezone: true, mode: 'date' }),
});

// @FollowsBlueprint schema-dsql-constraints
export const taskVoteTable = pgTable(
  'task_vote',
  {
    taskId: uuid('task_id').notNull(),
    adminId: text('admin_id').notNull(),
    kind: text('kind', { enum: VOTE_KINDS }).notNull(),
    points: integer('points'),
    castAt: timestamp('cast_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.taskId, table.adminId] })],
);

const taskLimitSchema = z.enum(TASK_LIMITS);

const taskTitleSchema = z
  .string()
  .trim()
  .min(INPUT_BOUNDS.taskTitleLength.minimum)
  .max(INPUT_BOUNDS.taskTitleLength.maximum);

const votePointsSchema = z
  .number()
  .int()
  .min(INPUT_BOUNDS.votePoints.minimum)
  .max(INPUT_BOUNDS.votePoints.maximum);

export const taskIdParamSchema = z.object({ id: z.guid() });

export const taskProposalSchema = z
  .object({
    title: taskTitleSchema,
    detail: z
      .string()
      .trim()
      .max(INPUT_BOUNDS.taskDetailLength.maximum)
      .default(NO_DETAIL)
      .transform((detail) => (detail === NO_DETAIL ? null : detail)),
    limit: taskLimitSchema,
  })
  .strict();

export const taskLimitChangeSchema = z
  .object({ limit: taskLimitSchema, seen: z.object({ limit: taskLimitSchema }).strict() })
  .strict();

export type TaskLimitChange = z.infer<typeof taskLimitChangeSchema>;

export const voteSchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('points'),
      points: votePointsSchema,
    })
    .strict(),
  z.object({ kind: z.literal('refusal') }).strict(),
]);

export const taskListToolInputSchema = z
  .object({ status: z.enum(TASK_STATUSES).optional() })
  .strict();

export const taskVoteToolInputSchema = z
  .object({ task: taskTitleSchema, points: votePointsSchema })
  .strict();

export const taskReferenceToolInputSchema = z.object({ task: taskTitleSchema }).strict();

export const taskLimitToolInputSchema = z
  .object({
    task: taskTitleSchema,
    limit: taskLimitSchema,
    seen: z.object({ limit: taskLimitSchema }).strict().describe('The limit list_tasks gave.'),
  })
  .strict();

export type TaskProposal = z.infer<typeof taskProposalSchema>;
