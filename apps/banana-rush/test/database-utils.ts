import { sql } from 'drizzle-orm';
import postgres from 'postgres';
import { getDatabase } from '@api/database/client';
import {
  createLockHelpers,
  holdWritesToTable,
  waitForLockWaiters,
} from '@borso/shared/persistence/database/lock-waiters';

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

export async function listTokenHashes(joinCode: string): Promise<readonly string[]> {
  const rows = await testSql()<{ token_hash: string }[]>`
    SELECT player.token_hash FROM player
    JOIN game ON game.id = player.game_id
    WHERE game.join_code = ${joinCode}
    ORDER BY player.seat_order`;
  return rows.map((row) => row.token_hash);
}

export async function listJoinCodesOfUnfinishedGames(): Promise<readonly string[]> {
  const rows = await testSql()<{ join_code: string }[]>`
    SELECT join_code FROM game WHERE status <> 'finished' ORDER BY join_code`;
  return rows.map((row) => row.join_code);
}

export async function listConnectionIds(): Promise<readonly string[]> {
  const rows = await testSql()<{ connection_id: string }[]>`
    SELECT connection_id FROM socket_connection ORDER BY connection_id`;
  return rows.map((row) => row.connection_id);
}

export async function listRoundOpenings(
  joinCode: string,
): Promise<readonly { readonly resolvedAt: Date; readonly nextRoundOpenedAt: Date }[]> {
  return await testSql()<{ resolvedAt: Date; nextRoundOpenedAt: Date }[]>`
    SELECT round_result.resolved_at AS "resolvedAt", game.round_opened_at AS "nextRoundOpenedAt"
    FROM round_result
    JOIN game ON game.id = round_result.game_id
    WHERE game.join_code = ${joinCode}`;
}

export const { runWithWritesToTableHeld } = createLockHelpers(getDatabase);

export async function runLastBidsReadingEachOther<Result>(
  sendFirst: () => Promise<Result>,
  sendSecond: () => Promise<Result>,
): Promise<readonly [Result, Result]> {
  const database = getDatabase();
  const sent = await database.transaction(async (readsOfPlayers) => {
    const written = await database.transaction(async (writesOfBids) => {
      await holdWritesToTable('bid')(writesOfBids);
      const first = sendFirst();
      await waitForLockWaiters(database, 1);
      const second = sendSecond();
      await waitForLockWaiters(database, 2);
      await readsOfPlayers.execute('LOCK TABLE player IN ACCESS EXCLUSIVE MODE');
      return { first, second };
    });
    await waitForLockWaiters(database, 2);
    return written;
  });
  return [await sent.first, await sent.second];
}
