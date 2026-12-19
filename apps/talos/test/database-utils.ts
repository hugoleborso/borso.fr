import { sql } from 'drizzle-orm';
import { ensureTalosOAuthResource } from '../api/src/auth/account-handling.adapter';
import { getDatabase } from '../api/src/database/client';
import {
  createLockHelpers,
  holdWritesToTable,
} from '@borso/shared/persistence/database/lock-waiters';

const TRUNCATE_EVERY_PUBLIC_TABLE = `DO $$ BEGIN EXECUTE (SELECT 'TRUNCATE ' || string_agg(format('%I', tablename), ', ') || ' CASCADE' FROM pg_tables WHERE schemaname = 'public'); END $$`;

// @FollowsBlueprint test-database-isolation
export async function truncateAllTables(): Promise<void> {
  await getDatabase().execute(sql.raw(TRUNCATE_EVERY_PUBLIC_TABLE));
  await ensureTalosOAuthResource();
}

export { holdWritesToTable };

export const { runWithWritesToTableHeld, runSecondWhileFirstWaitsOnHold } =
  createLockHelpers(getDatabase);
