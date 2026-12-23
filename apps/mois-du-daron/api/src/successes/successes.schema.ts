import { boolean, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { photoKeySchema } from '../photos/photos.schema';

// @FollowsBlueprint schema-dsql-constraints
export const successTable = pgTable('success', {
  id: uuid('id').primaryKey(),
  taskId: uuid('task_id').notNull(),
  memberId: text('member_id').notNull(),
  declaredAt: timestamp('declared_at', { withTimezone: true, mode: 'date' }).notNull(),
  proofKey: text('proof_key'),
  isProofAdminsOnly: boolean('is_proof_admins_only').notNull(),
  refusedAt: timestamp('refused_at', { withTimezone: true, mode: 'date' }),
  refusedBy: text('refused_by'),
  refusalReason: text('refusal_reason'),
});

// @FollowsBlueprint schema-dsql-constraints
export const memberTaskTable = pgTable(
  'member_task',
  {
    taskId: uuid('task_id').notNull(),
    memberId: text('member_id').notNull(),
    touchedAt: timestamp('touched_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.taskId, table.memberId] })],
);

export const successIdParamSchema = z.object({ id: z.guid() });

export const successDeclarationSchema = z
  .object({
    taskId: z.guid(),
    proofKey: photoKeySchema.optional(),
    isProofAdminsOnly: z.boolean(),
  })
  .strict();

export const successRefusalSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(INPUT_BOUNDS.refusalReasonLength.minimum)
      .max(INPUT_BOUNDS.refusalReasonLength.maximum),
  })
  .strict();

export type SuccessDeclaration = z.infer<typeof successDeclarationSchema>;
