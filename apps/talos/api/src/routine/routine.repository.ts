import { desc, eq } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import { routineRunTable } from './routine.schema';

export type RoutineRunRow = typeof routineRunTable.$inferSelect;

// @FollowsBlueprint repository-query
export async function insertRoutineRun(run: RoutineRunRow): Promise<void> {
  await getDatabase().insert(routineRunTable).values(run);
}

export async function listNewestRoutineRuns(limit: number): Promise<RoutineRunRow[]> {
  return await getDatabase()
    .select()
    .from(routineRunTable)
    .orderBy(desc(routineRunTable.firedAt), desc(routineRunTable.id))
    .limit(limit);
}

export async function findRoutineRun(id: string): Promise<RoutineRunRow | null> {
  const rows = await getDatabase()
    .select()
    .from(routineRunTable)
    .where(eq(routineRunTable.id, id))
    .limit(1);
  return rows[0] ?? null;
}
