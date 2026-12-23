import { asc, eq } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { authUserTable, taskTable, taskVoteTable } from '../database/schema';
import type { StoredVote } from './task-view.core';

type VoteRow = typeof taskVoteTable.$inferInsert;

function selectVotesWithAdmin(executor: DatabaseExecutor) {
  return executor
    .select({
      taskId: taskVoteTable.taskId,
      adminId: taskVoteTable.adminId,
      adminPseudo: authUserTable.name,
      kind: taskVoteTable.kind,
      points: taskVoteTable.points,
    })
    .from(taskVoteTable)
    .innerJoin(authUserTable, eq(authUserTable.id, taskVoteTable.adminId))
    .orderBy(asc(taskVoteTable.castAt), asc(taskVoteTable.adminId));
}

export async function runVoteTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
}

export async function lockSubmittedAt(
  executor: DatabaseExecutor,
  taskId: string,
): Promise<Date | null> {
  const [row] = await executor
    .select({ submittedAt: taskTable.submittedAt })
    .from(taskTable)
    .where(eq(taskTable.id, taskId))
    .for('update');
  return row?.submittedAt ?? null;
}

export async function listVoteRows(): Promise<StoredVote[]> {
  return await selectVotesWithAdmin(getDatabase());
}

export async function listVoteRowsOfTask(
  taskId: string,
  executor: DatabaseExecutor,
): Promise<StoredVote[]> {
  return await selectVotesWithAdmin(executor).where(eq(taskVoteTable.taskId, taskId));
}

// @FollowsBlueprint repository-idempotent-upsert
export async function upsertVote(executor: DatabaseExecutor, vote: VoteRow): Promise<void> {
  await executor
    .insert(taskVoteTable)
    .values(vote)
    .onConflictDoUpdate({ target: [taskVoteTable.taskId, taskVoteTable.adminId], set: vote });
}
