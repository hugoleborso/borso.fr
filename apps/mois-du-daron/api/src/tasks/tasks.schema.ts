import { integer, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import type { TaskLimit, Vote } from '@domain/competition.types';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';

const TASK_LIMITS = [
  'once',
  'daily',
  'weekly',
  'unlimited',
] as const satisfies readonly TaskLimit[];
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

export const taskIdParamSchema = z.object({ id: z.guid() });

export const taskProposalSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(INPUT_BOUNDS.taskTitleLength.minimum)
      .max(INPUT_BOUNDS.taskTitleLength.maximum),
    detail: z
      .string()
      .trim()
      .max(INPUT_BOUNDS.taskDetailLength.maximum)
      .default(NO_DETAIL)
      .transform((detail) => (detail === NO_DETAIL ? null : detail)),
    limit: taskLimitSchema,
  })
  .strict();

export const taskLimitChangeSchema = z.object({ limit: taskLimitSchema }).strict();

export const voteSchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('points'),
      points: z
        .number()
        .int()
        .min(INPUT_BOUNDS.votePoints.minimum)
        .max(INPUT_BOUNDS.votePoints.maximum),
    })
    .strict(),
  z.object({ kind: z.literal('refusal') }).strict(),
]);

export type TaskProposal = z.infer<typeof taskProposalSchema>;
