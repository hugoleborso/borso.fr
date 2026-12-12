import { and, eq } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { runnerBibClaimsTable, runnersTable } from './runner.schema';
import { narrowRunnerKind } from './runner.core';
import type { ConfirmedRunner, Runner, RunnerParticipation } from './runner.types';

const RUNNER_COLUMNS = {
  editionSlug: runnersTable.editionSlug,
  slug: runnersTable.slug,
  displayName: runnersTable.displayName,
  photoKey: runnersTable.photoKey,
  bib: runnersTable.bib,
};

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
    .select(RUNNER_COLUMNS)
    .from(runnersTable)
    .where(and(eq(runnersTable.editionSlug, editionSlug), eq(runnersTable.slug, runnerSlug)))
    .limit(1);
  return rows[0] ?? null;
}

// @FollowsBlueprint repository-query
export async function findRunnerForUpdate(
  executor: DatabaseExecutor,
  editionSlug: string,
  runnerSlug: string,
): Promise<Runner | null> {
  const rows = await executor
    .select(RUNNER_COLUMNS)
    .from(runnersTable)
    .where(and(eq(runnersTable.editionSlug, editionSlug), eq(runnersTable.slug, runnerSlug)))
    .limit(1)
    .for('update');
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
  return getDatabase()
    .select(RUNNER_COLUMNS)
    .from(runnersTable)
    .where(eq(runnersTable.editionSlug, editionSlug));
}

// @FollowsBlueprint repository-write-refused-by-the-primary-key
export async function didInsertConfirmedRunner(
  executor: DatabaseExecutor,
  runner: ConfirmedRunner,
): Promise<boolean> {
  const written = await executor
    .insert(runnersTable)
    .values(runner)
    .onConflictDoNothing({ target: [runnersTable.editionSlug, runnersTable.slug] })
    .returning({ slug: runnersTable.slug });
  return written.length > 0;
}

export async function setRunnerBib(
  executor: DatabaseExecutor,
  runner: Runner & { readonly bib: number },
): Promise<void> {
  await executor
    .update(runnersTable)
    .set({ bib: runner.bib })
    .where(
      and(eq(runnersTable.editionSlug, runner.editionSlug), eq(runnersTable.slug, runner.slug)),
    );
}

// @FollowsBlueprint repository-query
export async function listClaimedBibs(
  executor: DatabaseExecutor,
  editionSlug: string,
): Promise<readonly number[]> {
  const rows = await executor
    .select({ bib: runnerBibClaimsTable.bib })
    .from(runnerBibClaimsTable)
    .where(eq(runnerBibClaimsTable.editionSlug, editionSlug));
  return rows.map((row) => row.bib);
}

export async function deleteRunnerAndBibClaim(
  executor: DatabaseExecutor,
  editionSlug: string,
  runnerSlug: string,
): Promise<void> {
  await executor
    .delete(runnersTable)
    .where(and(eq(runnersTable.editionSlug, editionSlug), eq(runnersTable.slug, runnerSlug)));
  await executor
    .delete(runnerBibClaimsTable)
    .where(
      and(
        eq(runnerBibClaimsTable.editionSlug, editionSlug),
        eq(runnerBibClaimsTable.runnerSlug, runnerSlug),
      ),
    );
}

// @FollowsBlueprint repository-query
export async function listRunnerParticipationsForEdition(
  editionSlug: string,
): Promise<readonly RunnerParticipation[]> {
  const rows = await getDatabase()
    .select({
      slug: runnersTable.slug,
      kind: runnersTable.kind,
      accountId: runnersTable.accountId,
      teamId: runnersTable.teamId,
    })
    .from(runnersTable)
    .where(eq(runnersTable.editionSlug, editionSlug));
  return rows.map((row) => ({ ...row, kind: narrowRunnerKind(row.kind) }));
}
