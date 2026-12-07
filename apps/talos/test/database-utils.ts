import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDatabase } from '../api/src/database/client';

const ALL_TABLES = [
  'auth_attempt',
  'memory_alias',
  'memory_change_batch',
  'memory_citation',
  'memory_commitment',
  'memory_document',
  'memory_draft',
  'memory_entity',
  'memory_event',
  'memory_fact',
  'memory_focus_item',
  'memory_journal_entry',
  'memory_proposal',
  'memory_relation',
  'memory_source',
  'memory_state',
  'memory_todo',
  'memory_verb',
  'oauth_authorization_code',
  'oauth_client',
  'oauth_grant',
  'passkey',
  'push_subscription',
  'routine_run',
  'session',
  'webauthn_challenge',
];

// @FollowsBlueprint test-database-isolation
export async function truncateAllTables(): Promise<void> {
  await getDatabase().execute(
    sql.raw(`TRUNCATE ${ALL_TABLES.map((name) => `"${name}"`).join(', ')} CASCADE`),
  );
}

const LOCK_WAITER_POLL_MILLISECONDS = 10;
const LOCK_WAITER_DEADLINE_MILLISECONDS = 10_000;
const lockWaiterCountSchema = z.array(z.object({ waiting: z.coerce.number() }));

async function countLockWaiters(): Promise<number> {
  const rows: unknown = await getDatabase().execute(
    sql`SELECT count(*) AS waiting FROM pg_stat_activity
        WHERE datname = current_database() AND wait_event_type = 'Lock'`,
  );
  return lockWaiterCountSchema.parse(rows)[0]?.waiting ?? 0;
}

async function waitForLockWaiters(expected: number, tableName: string): Promise<void> {
  const deadline = Date.now() + LOCK_WAITER_DEADLINE_MILLISECONDS;
  while ((await countLockWaiters()) < expected) {
    if (Date.now() > deadline) {
      throw new Error(
        `fewer than ${expected} writers ever waited on table "${tableName}": check that the write under test touches it`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, LOCK_WAITER_POLL_MILLISECONDS));
  }
}

export async function runWithWritesToTableHeld<Result>(
  tableName: string,
  writers: number,
  start: () => Promise<Result>,
): Promise<Result> {
  const started = await getDatabase().transaction(async (transaction) => {
    await transaction.execute(sql.raw(`LOCK TABLE "${tableName}" IN SHARE MODE`));
    const pending = start();
    await waitForLockWaiters(writers, tableName);
    return { pending };
  });
  return await started.pending;
}
