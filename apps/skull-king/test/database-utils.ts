import { readFileSync } from 'node:fs';
import postgres, { type TransactionSql } from 'postgres';
import { z } from 'zod';
import {
  type StatementRunner,
  waitForLockWaiters,
} from '@borso/shared/persistence/database/lock-waiters';

const ACCOUNT_COPY_MIGRATION = new URL(
  '../api/src/database/migrations/0009_copy_accounts_into_better_auth.sql',
  import.meta.url,
);
const STATEMENT_BREAKPOINT = '--> statement-breakpoint';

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

const SIMULATED_CONFLICT_SEQUENCE = 'simulated_conflict_count';
const SIMULATED_CONFLICT_FUNCTION = 'simulated_conflict_abort';
const SIMULATED_CONFLICT_TRIGGER = 'simulated_conflict_trigger';

export interface SimulatedConflict {
  readonly countCommitsSeen: () => Promise<number>;
  readonly remove: () => Promise<void>;
}

// @FollowsBlueprint test-database-isolation
export async function abortCommitsUpdatingColumn(
  tableName: string,
  columnName: string,
  abortedCommits: number,
): Promise<SimulatedConflict> {
  const sql = testSql();
  await sql.unsafe(`DROP SEQUENCE IF EXISTS "${SIMULATED_CONFLICT_SEQUENCE}"`);
  await sql.unsafe(`CREATE SEQUENCE "${SIMULATED_CONFLICT_SEQUENCE}"`);
  await sql.unsafe(`CREATE OR REPLACE FUNCTION "${SIMULATED_CONFLICT_FUNCTION}"() RETURNS trigger AS $$
    BEGIN
      IF nextval('"${SIMULATED_CONFLICT_SEQUENCE}"') <= ${String(abortedCommits)} THEN
        RAISE EXCEPTION 'simulated commit conflict' USING ERRCODE = 'serialization_failure';
      END IF;
      RETURN NULL;
    END $$ LANGUAGE plpgsql`);
  await sql.unsafe(`CREATE CONSTRAINT TRIGGER "${SIMULATED_CONFLICT_TRIGGER}"
    AFTER UPDATE OF "${columnName}" ON "${tableName}"
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
    EXECUTE FUNCTION "${SIMULATED_CONFLICT_FUNCTION}"()`);
  return {
    countCommitsSeen: async () => {
      const rows = await sql.unsafe<{ seen: number }[]>(
        `SELECT CASE WHEN is_called THEN last_value ELSE 0 END::int AS seen FROM "${SIMULATED_CONFLICT_SEQUENCE}"`,
      );
      return rows[0]?.seen ?? 0;
    },
    remove: async () => {
      await sql.unsafe(`DROP TRIGGER "${SIMULATED_CONFLICT_TRIGGER}" ON "${tableName}"`);
      await sql.unsafe(`DROP FUNCTION "${SIMULATED_CONFLICT_FUNCTION}"()`);
      await sql.unsafe(`DROP SEQUENCE "${SIMULATED_CONFLICT_SEQUENCE}"`);
    },
  };
}

const lockWaiterCounter: StatementRunner = {
  execute: async (statement) => await testSql().unsafe(statement),
};

export interface LockHold {
  readonly heldOn: string;
  readonly take: (transaction: TransactionSql) => Promise<unknown>;
}

export function holdGameRow(joinCode: string): LockHold {
  return {
    heldOn: `the game row of ${joinCode}`,
    take: async (transaction) =>
      await transaction`SELECT 1 FROM game WHERE join_code = ${joinCode} FOR UPDATE`,
  };
}

export function holdWritesToTable(tableName: string): LockHold {
  return {
    heldOn: `table "${tableName}"`,
    take: async (transaction) =>
      await transaction.unsafe(`LOCK TABLE "${tableName}" IN SHARE MODE`),
  };
}

// @FollowsBlueprint test-database-isolation
export async function runWritersWhileHeld<First, Second>(
  hold: LockHold,
  first: () => Promise<First>,
  second: () => Promise<Second>,
): Promise<readonly [First, Second]> {
  const started = await testSql().begin(async (transaction) => {
    await hold.take(transaction);
    const firstPending = first();
    await waitForLockWaiters(lockWaiterCounter, 1, hold.heldOn);
    const secondPending = second();
    await waitForLockWaiters(lockWaiterCounter, 2, hold.heldOn);
    return { firstPending, secondPending };
  });
  return [await started.firstPending, await started.secondPending];
}

export async function countRows(query: string, parameters: readonly string[]): Promise<number> {
  const rows: unknown = await testSql().unsafe(query, [...parameters]);
  return z.array(z.object({ count: z.coerce.number() })).parse(rows)[0]?.count ?? 0;
}

export interface LegacyMember {
  readonly accountId: string;
  readonly name: string;
  readonly credentialId: string;
  readonly cosePublicKey: Uint8Array;
  readonly counter: number;
  readonly createdAt: Date;
}

// @FollowsBlueprint test-database-isolation
export async function seedLegacyMember(member: LegacyMember): Promise<void> {
  const sql = testSql();
  await sql`INSERT INTO account (id, name, icon, color, created_at)
    VALUES (${member.accountId}, ${member.name}, 'skull', 'gold', ${member.createdAt})`;
  await sql`INSERT INTO passkey (credential_id, account_id, public_key, counter, created_at)
    VALUES (${member.credentialId}, ${member.accountId}, ${Buffer.from(member.cosePublicKey)},
    ${member.counter}, ${member.createdAt})`;
}

export async function copyAccountsIntoAccountHandling(): Promise<void> {
  const statements = readFileSync(ACCOUNT_COPY_MIGRATION, 'utf8')
    .split(STATEMENT_BREAKPOINT)
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
  for (const statement of statements) await testSql().unsafe(statement);
}

export async function readRows(query: string, parameters: readonly string[]): Promise<unknown> {
  const rows: unknown = await testSql().unsafe(query, [...parameters]);
  return rows;
}
