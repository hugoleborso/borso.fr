import { and, eq } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import {
  narrowPassageSource,
  type PassageKey,
  type StationPassage,
  stationPassagesTable,
} from './passage.schema';

type StationPassageRow = typeof stationPassagesTable.$inferSelect;

// @FollowsBlueprint repository-row-mapper
function rowToStationPassage(row: StationPassageRow): StationPassage {
  return {
    editionSlug: row.editionSlug,
    runnerSlug: row.runnerSlug,
    loopIndex: row.loopIndex,
    stationId: row.stationId,
    passedAt: row.passedAt,
    source: narrowPassageSource(row.source),
  };
}

function matchesPassageKey(key: PassageKey) {
  return and(
    eq(stationPassagesTable.editionSlug, key.editionSlug),
    eq(stationPassagesTable.runnerSlug, key.runnerSlug),
    eq(stationPassagesTable.loopIndex, key.loopIndex),
    eq(stationPassagesTable.stationId, key.stationId),
  );
}

export async function runInOneTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
}

// @FollowsBlueprint repository-write-refused-by-the-primary-key
export async function didInsertPassage(
  executor: DatabaseExecutor,
  passage: StationPassage,
  recordedByAccountId: string,
  createdAt: Date,
): Promise<boolean> {
  const written = await executor
    .insert(stationPassagesTable)
    .values({ ...passage, recordedByAccountId, createdAt })
    .onConflictDoNothing()
    .returning({ stationId: stationPassagesTable.stationId });
  return written.length > 0;
}

export async function didDeletePassage(key: PassageKey): Promise<boolean> {
  const deleted = await getDatabase()
    .delete(stationPassagesTable)
    .where(matchesPassageKey(key))
    .returning({ stationId: stationPassagesTable.stationId });
  return deleted.length > 0;
}

export async function deleteAllEditionPassages(
  executor: DatabaseExecutor,
  editionSlug: string,
): Promise<void> {
  await executor
    .delete(stationPassagesTable)
    .where(eq(stationPassagesTable.editionSlug, editionSlug));
}

// @FollowsBlueprint repository-query
export async function listPassagesForEdition(
  editionSlug: string,
): Promise<readonly StationPassage[]> {
  const rows = await getDatabase()
    .select()
    .from(stationPassagesTable)
    .where(eq(stationPassagesTable.editionSlug, editionSlug));
  return rows.map(rowToStationPassage);
}

// @FollowsBlueprint repository-query
export async function hasPassageOfRunner(
  executor: DatabaseExecutor,
  editionSlug: string,
  runnerSlug: string,
): Promise<boolean> {
  const rows = await executor
    .select({ stationId: stationPassagesTable.stationId })
    .from(stationPassagesTable)
    .where(
      and(
        eq(stationPassagesTable.editionSlug, editionSlug),
        eq(stationPassagesTable.runnerSlug, runnerSlug),
      ),
    )
    .limit(1);
  return rows.length > 0;
}
