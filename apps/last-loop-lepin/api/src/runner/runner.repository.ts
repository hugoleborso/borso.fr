import { and, eq } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { runnersTable } from './runner.schema';
import type { Runner } from './runner.types';

// @FollowsBlueprint repository-write-refused-by-the-primary-key
export async function didInsertRunner(runner: Runner): Promise<boolean> {
  const written = await getDatabase()
    .insert(runnersTable)
    .values(runner)
    .onConflictDoNothing({ target: [runnersTable.editionSlug, runnersTable.slug] })
    .returning({ slug: runnersTable.slug });
  return written.length > 0;
}

export async function findRunner(editionSlug: string, runnerSlug: string): Promise<Runner | null> {
  const rows = await getDatabase()
    .select()
    .from(runnersTable)
    .where(and(eq(runnersTable.editionSlug, editionSlug), eq(runnersTable.slug, runnerSlug)))
    .limit(1);
  return rows[0] ?? null;
}

export async function deleteAllEditionRunners(
  executor: DatabaseExecutor,
  editionSlug: string,
): Promise<void> {
  await executor.delete(runnersTable).where(eq(runnersTable.editionSlug, editionSlug));
}

// @FollowsBlueprint repository-query
export async function listRunnersForEdition(editionSlug: string): Promise<readonly Runner[]> {
  return getDatabase().select().from(runnersTable).where(eq(runnersTable.editionSlug, editionSlug));
}
