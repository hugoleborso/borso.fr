import { randomBytes } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { accountSessionsTable, accountsTable } from '../api/src/auth/auth.schema';
import { getDatabase } from '../api/src/database/client';
import {
  createLockHelpers,
  holdWritesToTable,
} from '@borso/shared/persistence/database/lock-waiters';

const TRUNCATE_EVERY_PUBLIC_TABLE = `DO $$ BEGIN EXECUTE (SELECT 'TRUNCATE ' || string_agg(format('%I', tablename), ', ') || ' RESTART IDENTITY CASCADE' FROM pg_tables WHERE schemaname = 'public'); END $$`;

/**
 * @Blueprint test-database-isolation
 * @BlueprintName Test Database Isolation
 * @BlueprintUsage Use for giving every suite a clean database without rebuilding the schema, which is the expensive step.
 * @BlueprintDescription Empties every table `pg_tables` lists in `public` in a single `TRUNCATE ... CASCADE`, so a new table is emptied with no line to add here, no list can miss one, and the ordering problems a sequence of deletes would raise never come up.
 */
export async function truncateAllTables(): Promise<void> {
  await getDatabase().execute(sql.raw(TRUNCATE_EVERY_PUBLIC_TABLE));
}

const CONCURRENT_CONNECTIONS_TO_OPEN = 4;

export async function openConnectionsForConcurrentRequests(): Promise<void> {
  const database = getDatabase();
  await Promise.all(
    Array.from({ length: CONCURRENT_CONNECTIONS_TO_OPEN }, () => database.execute(sql`SELECT 1`)),
  );
}

export const { runWithWritesToTableHeld, runSecondWhileFirstWaitsOnHold } =
  createLockHelpers(getDatabase);

export { holdWritesToTable };

export const TEST_ORGANISER_EMAIL = 'organiser@last-loop-lepin.test';

const TEST_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export interface TestAccount {
  id: string;
  email: string;
  displayName: string;
}

// @FollowsBlueprint test-database-isolation
export async function sessionCookieFor(account: TestAccount): Promise<string> {
  const now = new Date();
  await getDatabase()
    .insert(accountsTable)
    .values({
      ...account,
      googleSubject: account.id,
      signInMethod: 'google',
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing();
  const sessionId = randomBytes(16).toString('hex');
  const expiresAt = new Date(now.getTime() + TEST_SESSION_TTL_MS);
  await getDatabase()
    .insert(accountSessionsTable)
    .values({ id: sessionId, accountId: account.id, expiresAt, createdAt: now });
  return `lastloop_session=${sessionId}`;
}

// @FollowsBlueprint test-database-isolation
export async function organiserSessionCookie(): Promise<string> {
  process.env.ORGANISER_BOOTSTRAP_EMAILS = TEST_ORGANISER_EMAIL;
  return sessionCookieFor({
    id: 'google-sub-test-organiser',
    email: TEST_ORGANISER_EMAIL,
    displayName: 'Test Organiser',
  });
}

// @FollowsBlueprint test-database-isolation
export async function runnerSessionCookie(): Promise<string> {
  return sessionCookieFor({
    id: 'google-sub-test-runner',
    email: 'runner@last-loop-lepin.test',
    displayName: 'Test Runner',
  });
}
