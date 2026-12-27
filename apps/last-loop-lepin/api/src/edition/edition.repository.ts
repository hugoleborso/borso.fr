import { and, eq } from 'drizzle-orm';
import { type DatabaseExecutor, type DatabaseTransaction, getDatabase } from '../database/client';
import { editionsTable, gpxMetadataSchema, isEditionStatus } from './edition.schema';
import type { EditionStatus, RaceEdition } from './edition.types';

interface EditionRow {
  readonly slug: string;
  readonly displayName: string;
  readonly startsAt: Date;
  readonly endsAt: Date;
  readonly sunriseAt: Date;
  readonly sunsetAt: Date;
  readonly intervalMinutes: number;
  readonly gpx: string;
  readonly status: string;
}

// @FollowsBlueprint repository-row-mapper
function rowToEdition(row: EditionRow): RaceEdition {
  const gpxRaw: unknown = JSON.parse(row.gpx);
  const gpx = gpxMetadataSchema.parse(gpxRaw);
  if (!isEditionStatus(row.status)) {
    throw new Error(`unknown edition status in database: ${row.status}`);
  }
  return {
    slug: row.slug,
    displayName: row.displayName,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    sunriseAt: row.sunriseAt,
    sunsetAt: row.sunsetAt,
    intervalMinutes: row.intervalMinutes,
    gpx,
    status: row.status,
  };
}

export async function didInsertEdition(edition: RaceEdition): Promise<boolean> {
  const written = await getDatabase()
    .insert(editionsTable)
    .values({
      slug: edition.slug,
      displayName: edition.displayName,
      startsAt: edition.startsAt,
      endsAt: edition.endsAt,
      sunriseAt: edition.sunriseAt,
      sunsetAt: edition.sunsetAt,
      intervalMinutes: edition.intervalMinutes,
      gpx: JSON.stringify(edition.gpx),
      status: edition.status,
    })
    .onConflictDoNothing()
    .returning({ slug: editionsTable.slug });
  return written.length > 0;
}

/**
 * @Blueprint repository-idempotent-upsert
 * @BlueprintName Repository Idempotent Upsert
 * @BlueprintUsage Use for a write a caller may replay, so a fixture or a retry does not need a delete first.
 * @BlueprintDescription Builds the column values once and passes the same object to `values` and to `onConflictDoUpdate`, keyed on the slug, so inserting and replacing stay in step and a second call with different content overwrites rather than failing on the primary key.
 */
export async function upsertEdition(edition: RaceEdition): Promise<void> {
  const values = {
    slug: edition.slug,
    displayName: edition.displayName,
    startsAt: edition.startsAt,
    endsAt: edition.endsAt,
    sunriseAt: edition.sunriseAt,
    sunsetAt: edition.sunsetAt,
    intervalMinutes: edition.intervalMinutes,
    gpx: JSON.stringify(edition.gpx),
    status: edition.status,
  };
  await getDatabase()
    .insert(editionsTable)
    .values(values)
    .onConflictDoUpdate({ target: editionsTable.slug, set: values });
}

const EDITION_COLUMNS = {
  slug: editionsTable.slug,
  displayName: editionsTable.displayName,
  startsAt: editionsTable.startsAt,
  endsAt: editionsTable.endsAt,
  sunriseAt: editionsTable.sunriseAt,
  sunsetAt: editionsTable.sunsetAt,
  intervalMinutes: editionsTable.intervalMinutes,
  gpx: editionsTable.gpx,
  status: editionsTable.status,
};

// @FollowsBlueprint repository-query
export async function findEditionForUpdate(
  executor: DatabaseExecutor,
  slug: string,
): Promise<RaceEdition | null> {
  const rows = await executor
    .select(EDITION_COLUMNS)
    .from(editionsTable)
    .where(eq(editionsTable.slug, slug))
    .limit(1)
    .for('update');

  const row = rows[0];
  return row === undefined ? null : rowToEdition(row);
}

// @FollowsBlueprint repository-query
export async function findEditionBySlug(slug: string): Promise<RaceEdition | null> {
  const rows = await getDatabase()
    .select(EDITION_COLUMNS)
    .from(editionsTable)
    .where(eq(editionsTable.slug, slug))
    .limit(1);

  const row = rows[0];
  return row === undefined ? null : rowToEdition(row);
}

export async function listEditions(): Promise<readonly RaceEdition[]> {
  const rows = await getDatabase().select().from(editionsTable);
  return rows.map((row) => rowToEdition(row));
}

// @FollowsBlueprint repository-query
export async function updateEditionStatus(
  slug: string,
  { from, to }: { readonly from: EditionStatus; readonly to: EditionStatus },
): Promise<RaceEdition | null> {
  const [updated] = await getDatabase()
    .update(editionsTable)
    .set({ status: to })
    .where(and(eq(editionsTable.slug, slug), eq(editionsTable.status, from)))
    .returning();
  return updated === undefined ? null : rowToEdition(updated);
}

// @FollowsBlueprint repository-query
export async function hasEdition(
  slug: string,
  executor: DatabaseExecutor = getDatabase(),
): Promise<boolean> {
  const found = await executor
    .select({ slug: editionsTable.slug })
    .from(editionsTable)
    .where(eq(editionsTable.slug, slug));
  return found.length > 0;
}

const KEPT = Symbol('edition kept from being deleted');

export interface KeptEdition {
  readonly [KEPT]: true;
  readonly slug: string;
  readonly executor: DatabaseTransaction;
}

export async function keepEditionWithin(
  executor: DatabaseTransaction,
  slug: string,
): Promise<KeptEdition | null> {
  const kept = await executor
    .select({ slug: editionsTable.slug })
    .from(editionsTable)
    .where(eq(editionsTable.slug, slug))
    .for('key share');
  return kept.length > 0 ? { [KEPT]: true, slug, executor } : null;
}

function matchEditionStillInSetup(slug: string) {
  return and(eq(editionsTable.slug, slug), eq(editionsTable.status, 'setup'));
}

export async function didUpdateEditionInSetup(
  executor: DatabaseExecutor,
  slug: string,
  edition: RaceEdition,
): Promise<boolean> {
  const updated = await executor
    .update(editionsTable)
    .set({
      displayName: edition.displayName,
      startsAt: edition.startsAt,
      endsAt: edition.endsAt,
      sunriseAt: edition.sunriseAt,
      sunsetAt: edition.sunsetAt,
      intervalMinutes: edition.intervalMinutes,
      gpx: JSON.stringify(edition.gpx),
    })
    .where(matchEditionStillInSetup(slug))
    .returning({ slug: editionsTable.slug });
  return updated.length > 0;
}

export async function didDeleteEditionInSetup(
  executor: DatabaseExecutor,
  slug: string,
): Promise<boolean> {
  const deleted = await executor
    .delete(editionsTable)
    .where(matchEditionStillInSetup(slug))
    .returning({ slug: editionsTable.slug });
  return deleted.length > 0;
}

/**
 * @Blueprint repository-owned-transaction
 * @BlueprintName Transaction The Owning Slice Lends Out
 * @BlueprintUsage Use when deleting a row means deleting rows another bounded context owns, which `borso/no-cross-slice-repository-imports` stops a service reaching directly.
 * @BlueprintDescription Hands the executor to a callback rather than exposing the client, so the owning service composes the other slices' service calls into one transaction without importing their repositories. Every function it calls takes the executor as a required argument, because an optional `executor ?? getDatabase()` would make running the second half outside the transaction merely discouraged rather than impossible, and would add a branch no test covers.
 */
export async function runInOneTransaction<Result>(
  work: (executor: DatabaseTransaction) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
}
