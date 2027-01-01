import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import type { TaskLimit } from '@domain/competition.types';
import { TASK_LIMITS } from '@domain/task-limit.core';
import { z } from 'zod';

export interface TaskProposalValues {
  readonly title: string;
  readonly detail: string;
  readonly limit: TaskLimit;
}

export const EMPTY_TASK_PROPOSAL: TaskProposalValues = { title: '', detail: '', limit: 'once' };

// @FollowsBlueprint core-form-schema
const taskProposalSchema = z.object({
  title: z
    .string()
    .trim()
    .min(INPUT_BOUNDS.taskTitleLength.minimum)
    .max(INPUT_BOUNDS.taskTitleLength.maximum),
  detail: z.string().trim().max(INPUT_BOUNDS.taskDetailLength.maximum),
  limit: z.enum(TASK_LIMITS),
});

export function readTaskProposal(typed: TaskProposalValues): TaskProposalValues | null {
  return taskProposalSchema.safeParse(typed).data ?? null;
}

type SentProposal = Pick<TaskProposalValues, 'title' | 'limit'> & {
  readonly detail?: string | undefined;
};

export function isProposalTyped(
  sent: SentProposal | undefined,
  typed: TaskProposalValues,
): boolean {
  const proposal = readTaskProposal(typed);
  if (proposal === null) return false;
  return (
    sent?.title === proposal.title &&
    sent.detail === proposal.detail &&
    sent.limit === proposal.limit
  );
}
