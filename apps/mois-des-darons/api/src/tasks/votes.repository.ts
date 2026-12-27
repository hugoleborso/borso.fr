import { asc, eq } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { authUserTable, successTable, taskTable, taskVoteTable } from '../database/schema';
import type { StoredTask, StoredVote } from './task-view.core';

type VoteRow = typeof taskVoteTable.$inferInsert;

function selectVotesWithAdmin(executor: DatabaseExecutor) {
  return executor
    .select({
      taskId: taskVoteTable.taskId,
      adminId: taskVoteTable.adminId,
      adminPseudo: authUserTable.name,
      kind: taskVoteTable.kind,
      points: taskVoteTable.points,
      castAt: taskVoteTable.castAt,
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

export async function lockTask(
  executor: DatabaseExecutor,
  taskId: string,
): Promise<Pick<StoredTask, 'firstPointsAt' | 'proposedBy'> | null> {
  const [row] = await executor
    .select({ firstPointsAt: taskTable.firstPointsAt, proposedBy: taskTable.proposedBy })
    .from(taskTable)
    .where(eq(taskTable.id, taskId))
    .for('update');
  return row ?? null;
}

export async function saveFirstPointsAt(
  executor: DatabaseExecutor,
  taskId: string,
  firstPointsAt: Date | null,
): Promise<void> {
  await executor.update(taskTable).set({ firstPointsAt }).where(eq(taskTable.id, taskId));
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

export async function hasSuccess(executor: DatabaseExecutor, taskId: string): Promise<boolean> {
  const rows = await executor
    .select({ id: successTable.id })
    .from(successTable)
    .where(eq(successTable.taskId, taskId))
    .limit(1);
  return rows.length > 0;
}

export async function deleteTaskRows(executor: DatabaseExecutor, taskId: string): Promise<void> {
  await executor.delete(taskVoteTable).where(eq(taskVoteTable.taskId, taskId));
  await executor.delete(taskTable).where(eq(taskTable.id, taskId));
}
