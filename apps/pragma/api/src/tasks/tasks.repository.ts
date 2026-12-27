import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { type DeletionOutcome, selectDeletionOutcome } from '../helpers/persistence/deletion.core';
import {
  refuseUnseenChange,
  type SeenValues,
} from '@borso/shared/persistence/database/seen-change';
import { selectWrittenRow, type WrittenRow } from '../helpers/persistence/written-row.utils';
import { DEFAULT_TASK_STATUS, TASK_STATUSES, type TaskStatus } from '@domain/task-status.core';
import { taskTable } from './tasks.schema';

const taskStatusSchema = z.enum(TASK_STATUSES);

type TaskTableRow = typeof taskTable.$inferSelect;

export type TaskRow = Omit<TaskTableRow, 'status'> & { status: TaskStatus };

export type TaskPersistedShape = Partial<Omit<TaskRow, 'id'>>;

export type TaskInsertShape = Partial<TaskRow>;

// @FollowsBlueprint repository-projection
const PROJECTION = {
  id: taskTable.id,
  title: taskTable.title,
  notes: taskTable.notes,
  status: taskTable.status,
  assigneeId: taskTable.assigneeId,
  songId: taskTable.songId,
  sessionId: taskTable.sessionId,
  dueDate: taskTable.dueDate,
} as const;

function toTaskRow(row: TaskTableRow): TaskRow {
  return { ...row, status: taskStatusSchema.parse(row.status) };
}

// @FollowsBlueprint repository-owned-transaction
export async function runInOneTaskTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
}

export async function listTasks(): Promise<TaskRow[]> {
  const database = getDatabase();
  const rows = await database.select(PROJECTION).from(taskTable);
  return rows.map(toTaskRow);
}

async function findTaskWithin(executor: DatabaseExecutor, id: string): Promise<TaskRow | null> {
  const [row] = await executor
    .select(PROJECTION)
    .from(taskTable)
    .where(eq(taskTable.id, id))
    .limit(1);
  return row === undefined ? null : toTaskRow(row);
}

// @FollowsBlueprint repository-idempotent-upsert
export async function insertTaskWithin(
  executor: DatabaseExecutor,
  values: TaskInsertShape,
): Promise<WrittenRow<TaskRow>> {
  const [row] = await executor
    .insert(taskTable)
    .values({
      id: values.id,
      title: values.title ?? '',
      notes: values.notes ?? '',
      status: values.status ?? DEFAULT_TASK_STATUS,
      assigneeId: values.assigneeId ?? null,
      songId: values.songId ?? null,
      sessionId: values.sessionId ?? null,
      dueDate: values.dueDate ?? null,
    })
    .onConflictDoNothing({ target: taskTable.id })
    .returning(PROJECTION);
  return await selectWrittenRow(
    row === undefined ? undefined : toTaskRow(row),
    async () => await findTaskWithin(executor, values.id ?? ''),
  );
}

// @FollowsBlueprint repository-conditional-claim
async function findClaimedTaskWithin(
  executor: DatabaseExecutor,
  id: string,
): Promise<TaskRow | null> {
  const [row] = await executor
    .update(taskTable)
    .set({ title: sql`${taskTable.title}` })
    .where(eq(taskTable.id, id))
    .returning(PROJECTION);
  return row === undefined ? null : toTaskRow(row);
}

export async function updateTaskWithin(
  executor: DatabaseExecutor,
  id: string,
  updates: TaskPersistedShape,
  seen?: SeenValues,
): Promise<TaskRow | null> {
  refuseUnseenChange(seen, updates, (await findClaimedTaskWithin(executor, id)) ?? {});
  const [row] = await executor
    .update(taskTable)
    .set(updates)
    .where(eq(taskTable.id, id))
    .returning(PROJECTION);
  return row === undefined ? null : toTaskRow(row);
}

export async function deleteTask(id: string): Promise<DeletionOutcome> {
  const database = getDatabase();
  const deleted = await database
    .delete(taskTable)
    .where(eq(taskTable.id, id))
    .returning({ id: taskTable.id });
  return selectDeletionOutcome(deleted.length);
}

export async function detachDeletedSongFromTasks(
  transaction: DatabaseExecutor,
  songId: string,
): Promise<void> {
  await transaction.update(taskTable).set({ songId: null }).where(eq(taskTable.songId, songId));
}

export async function detachDeletedSessionFromTasks(
  transaction: DatabaseExecutor,
  sessionId: string,
): Promise<void> {
  await transaction
    .update(taskTable)
    .set({ sessionId: null })
    .where(eq(taskTable.sessionId, sessionId));
}

export async function unassignTasksOfDeletedMember(
  transaction: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  await transaction
    .update(taskTable)
    .set({ assigneeId: null })
    .where(eq(taskTable.assigneeId, memberId));
}
