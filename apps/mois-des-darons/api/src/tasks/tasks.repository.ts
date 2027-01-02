import { and, desc, eq, inArray } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import { authUserTable, taskTable } from '../database/schema';
import type { StoredTask } from './task-view.core';

type NewTaskRow = typeof taskTable.$inferInsert;

function selectTasksWithProposer() {
  return getDatabase()
    .select({
      id: taskTable.id,
      title: taskTable.title,
      detail: taskTable.detail,
      limit: taskTable.limit,
      proposedBy: taskTable.proposedBy,
      proposerPseudo: authUserTable.name,
      submittedAt: taskTable.submittedAt,
      firstPointsAt: taskTable.firstPointsAt,
    })
    .from(taskTable)
    .innerJoin(authUserTable, eq(authUserTable.id, taskTable.proposedBy));
}

// @FollowsBlueprint repository-query
export async function listTaskRows(): Promise<StoredTask[]> {
  return await selectTasksWithProposer().orderBy(desc(taskTable.submittedAt), desc(taskTable.id));
}

export async function findTaskRow(taskId: string): Promise<StoredTask | null> {
  const [row] = await selectTasksWithProposer().where(eq(taskTable.id, taskId));
  return row ?? null;
}

export async function insertTask(task: NewTaskRow): Promise<void> {
  await getDatabase().insert(taskTable).values(task);
}

export async function didUpdateTaskLimit(
  taskId: string,
  limit: StoredTask['limit'],
  seenLimit: StoredTask['limit'],
): Promise<boolean> {
  const updated = await getDatabase()
    .update(taskTable)
    .set({ limit })
    .where(and(eq(taskTable.id, taskId), inArray(taskTable.limit, [seenLimit, limit])))
    .returning({ id: taskTable.id });
  return updated.length > 0;
}
