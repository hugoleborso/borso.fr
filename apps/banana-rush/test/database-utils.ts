import { sql } from 'drizzle-orm';
import postgres from 'postgres';
import { z } from 'zod';
import { getDatabase } from '@api/database/client';

const TRUNCATED_TABLES = [
  'bid',
  'round_result',
  'socket_connection',
  'seat_claim',
  'avatar_claim',
  'join_code_claim',
  'player',
  'game',
];

let cachedSql: ReturnType<typeof postgres> | null = null;

function testSql(): ReturnType<typeof postgres> {
  const url = process.env.DATABASE_URL;
  if (url === undefined) throw new Error('DATABASE_URL is not set in the back-e2e suite');
  cachedSql ??= postgres(url, { onnotice: () => undefined });
  return cachedSql;
}

// @FollowsBlueprint test-database-isolation
export async function truncateAllTables(): Promise<void> {
  await testSql().unsafe(`TRUNCATE ${TRUNCATED_TABLES.join(', ')} CASCADE`);
}

const CONCURRENT_CONNECTIONS_TO_OPEN = 6;

export async function openConnectionsForConcurrentRequests(): Promise<void> {
  const database = getDatabase();
  await Promise.all(
    Array.from({ length: CONCURRENT_CONNECTIONS_TO_OPEN }, () => database.execute(sql`SELECT 1`)),
  );
}

export async function listSeatOrders(joinCode: string): Promise<readonly number[]> {
  const rows = await testSql()<{ seat_order: number }[]>`
    SELECT player.seat_order FROM player
    JOIN game ON game.id = player.game_id
    WHERE game.join_code = ${joinCode}
    ORDER BY player.seat_order`;
  return rows.map((row) => row.seat_order);
}

export async function countGames(): Promise<number> {
  const rows = await testSql()<{ games: number }[]>`SELECT count(*)::int AS games FROM game`;
  return rows[0]?.games ?? 0;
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
