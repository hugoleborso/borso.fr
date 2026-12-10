import { and, eq } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { runnerBibClaimsTable, runnersTable } from './runner.schema';
import type { Runner } from './runner.types';

// @FollowsBlueprint repository-write-refused-by-the-primary-key
export async function didInsertRunner(
  executor: DatabaseExecutor,
  runner: Runner,
): Promise<boolean> {
  const written = await executor
    .insert(runnersTable)
    .values(runner)
    .onConflictDoNothing({ target: [runnersTable.editionSlug, runnersTable.slug] })
    .returning({ slug: runnersTable.slug });
  return written.length > 0;
}

// @FollowsBlueprint repository-write-refused-by-the-primary-key
export async function didClaimBib(
  executor: DatabaseExecutor,
  runner: Runner & { readonly bib: number },
): Promise<boolean> {
  const written = await executor
    .insert(runnerBibClaimsTable)
    .values({ editionSlug: runner.editionSlug, bib: runner.bib, runnerSlug: runner.slug })
    .onConflictDoNothing()
    .returning({ bib: runnerBibClaimsTable.bib });
  return written.length > 0;
}

export async function runInOneTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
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
  await executor
    .delete(runnerBibClaimsTable)
    .where(eq(runnerBibClaimsTable.editionSlug, editionSlug));
}

// @FollowsBlueprint repository-query
export async function listRunnersForEdition(editionSlug: string): Promise<readonly Runner[]> {
  return getDatabase().select().from(runnersTable).where(eq(runnersTable.editionSlug, editionSlug));
}
