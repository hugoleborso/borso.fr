import postgres from 'postgres';
import { createLockHelpers } from '@borso/shared/persistence/database/lock-waiters';
import { getDatabase } from '@api/database/client';

const TRUNCATE_EVERY_PUBLIC_TABLE = `DO $$ BEGIN EXECUTE (SELECT 'TRUNCATE ' || string_agg(format('%I', tablename), ', ') || ' CASCADE' FROM pg_tables WHERE schemaname = 'public'); END $$`;

let cachedSql: ReturnType<typeof postgres> | null = null;

function testSql(): ReturnType<typeof postgres> {
  const url = process.env.DATABASE_URL;
  if (url === undefined) throw new Error('DATABASE_URL is not set in the back-e2e suite');
  cachedSql ??= postgres(url, { onnotice: () => undefined });
  return cachedSql;
}

// @FollowsBlueprint test-database-isolation
export async function truncateAllTables(): Promise<void> {
  await testSql().unsafe(TRUNCATE_EVERY_PUBLIC_TABLE);
}

export const { runWithWritesToTableHeld, runSecondWhileFirstWaitsOnHold } =
  createLockHelpers(getDatabase);

const SIMULATED_CONFLICT_SEQUENCE = 'simulated_conflict_attempt';
const SIMULATED_CONFLICT_FUNCTION = 'abort_with_simulated_conflict';
const SIMULATED_CONFLICT_TRIGGER = 'simulated_conflict_at_commit';

export type SimulatedConflictRemoval = () => Promise<void>;

export async function abortCommitsWritingTable(
  tableName: string,
  abortedCommits: number,
): Promise<SimulatedConflictRemoval> {
  await testSql().unsafe(`CREATE SEQUENCE "${SIMULATED_CONFLICT_SEQUENCE}"`);
  await testSql().unsafe(`CREATE FUNCTION "${SIMULATED_CONFLICT_FUNCTION}"() RETURNS trigger AS $$
      BEGIN
        IF nextval('"${SIMULATED_CONFLICT_SEQUENCE}"') <= ${String(abortedCommits)} THEN
          RAISE EXCEPTION 'simulated commit conflict' USING ERRCODE = 'serialization_failure';
        END IF;
        RETURN NULL;
      END $$ LANGUAGE plpgsql`);
  await testSql().unsafe(`CREATE CONSTRAINT TRIGGER "${SIMULATED_CONFLICT_TRIGGER}"
      AFTER INSERT OR UPDATE OR DELETE ON "${tableName}"
      DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
      EXECUTE FUNCTION "${SIMULATED_CONFLICT_FUNCTION}"()`);
  return async () => {
    await testSql().unsafe(`DROP TRIGGER "${SIMULATED_CONFLICT_TRIGGER}" ON "${tableName}"`);
    await testSql().unsafe(`DROP FUNCTION "${SIMULATED_CONFLICT_FUNCTION}"()`);
    await testSql().unsafe(`DROP SEQUENCE "${SIMULATED_CONFLICT_SEQUENCE}"`);
  };
}
