import { readFileSync } from 'node:fs';
import { sql } from 'drizzle-orm';
import { signInWithoutGoogle } from '../api/src/auth/auth.service';
import { getDatabase } from '../api/src/database/client';
import {
  createLockHelpers,
  holdWritesToTable,
  type LockHold,
  type StatementRunner,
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

const ACCOUNT_COPY_MIGRATION = new URL(
  '../api/src/database/migrations/0016_copy_accounts_into_better_auth.sql',
  import.meta.url,
);
const STATEMENT_BREAKPOINT = '--> statement-breakpoint';

// @FollowsBlueprint test-database-isolation
export async function runAccountCopyMigration(): Promise<void> {
  const statements = readFileSync(ACCOUNT_COPY_MIGRATION, 'utf8').split(STATEMENT_BREAKPOINT);
  for (const statement of statements) {
    await getDatabase().execute(sql.raw(statement));
  }
}

const CONCURRENT_CONNECTIONS_TO_OPEN = 4;

export async function openConnectionsForConcurrentRequests(): Promise<void> {
  const database = getDatabase();
  await Promise.all(
    Array.from({ length: CONCURRENT_CONNECTIONS_TO_OPEN }, () => database.execute(sql`SELECT 1`)),
  );
}

export const { runWithWritesToTableHeld, runSecondWhileFirstWaitsOnHold, runWhileWaitingOnHold } =
  createLockHelpers(getDatabase);

// @FollowsBlueprint test-database-isolation
export function holdReadsOfTable(tableName: string): LockHold<StatementRunner> {
  return async (transaction) =>
    await transaction.execute(`LOCK TABLE "${tableName}" IN ACCESS EXCLUSIVE MODE`);
}

export { holdWritesToTable };

export const TEST_ORGANISER_EMAIL = 'organiser@last-loop-lepin.test';

export interface TestAccount {
  id: string;
  email: string;
  displayName: string;
}

const COOKIE_ATTRIBUTE_SEPARATOR = ';';

export function readCookiePair(setCookieHeaders: readonly string[]): string {
  const [setCookieHeader] = setCookieHeaders;
  if (setCookieHeader === undefined) throw new Error('the sign-in set no cookie');
  return setCookieHeader.split(COOKIE_ATTRIBUTE_SEPARATOR)[0] ?? '';
}

// @FollowsBlueprint test-database-isolation
export async function sessionCookieFor(account: TestAccount): Promise<string> {
  const signIn = await signInWithoutGoogle(
    { subject: account.id, email: account.email, displayName: account.displayName },
    new Date(),
  );
  return readCookiePair(signIn.setCookieHeaders);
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
