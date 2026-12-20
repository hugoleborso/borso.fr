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

export async function listTokenHashes(code: string): Promise<readonly string[]> {
  const rows = await testSql()<{ token_hash: string | null }[]>`
    SELECT token_hash FROM seat WHERE game_code = ${code} ORDER BY seat_index`;
  return rows.flatMap((row) => (row.token_hash === null ? [] : [row.token_hash]));
}

export async function countRecords(code: string): Promise<number> {
  const rows = await testSql()<{ records: number }[]>`
    SELECT count(*)::int AS records FROM game_action WHERE game_code = ${code}`;
  return rows[0]?.records ?? 0;
}

export interface ConnectionRow {
  readonly connectionId: string;
  readonly seatIndex: number | null;
  readonly isClosed: boolean;
}

export async function listConnections(code: string): Promise<readonly ConnectionRow[]> {
  const rows = await testSql()<
    { connection_id: string; seat_index: number | null; disconnected_at: Date | null }[]
  >`
    SELECT connection_id, seat_index, disconnected_at FROM socket_connection
    WHERE game_code = ${code} ORDER BY connection_id`;
  return rows.map((row) => ({
    connectionId: row.connection_id,
    seatIndex: row.seat_index,
    isClosed: row.disconnected_at !== null,
  }));
}

export interface AbsenceRow {
  readonly seatIndex: number;
  readonly isEnded: boolean;
}

export async function listAbsences(code: string): Promise<readonly AbsenceRow[]> {
  const rows = await testSql()<{ seat_index: number; ended_at: Date | null }[]>`
    SELECT seat_index, ended_at FROM seat_absence WHERE game_code = ${code} ORDER BY since`;
  return rows.map((row) => ({ seatIndex: row.seat_index, isEnded: row.ended_at !== null }));
}

export async function lowerPointTarget(code: string, pointTarget: number): Promise<void> {
  const rows = await testSql()<
    { settings: string }[]
  >`SELECT settings FROM game WHERE code = ${code}`;
  const stored: unknown = JSON.parse(rows[0]?.settings ?? '{}');
  const settings = JSON.stringify({ ...Object(stored), pointTarget });
  await testSql()`UPDATE game SET settings = ${settings} WHERE code = ${code}`;
}

export const { runWithWritesToTableHeld } = createLockHelpers(getDatabase);
