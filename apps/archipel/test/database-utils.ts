import postgres from 'postgres';
import { z } from 'zod';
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
    { settings: string; snapshot: string }[]
  >`SELECT settings, snapshot FROM game WHERE code = ${code}`;
  const stored: unknown = JSON.parse(rows[0]?.settings ?? '{}');
  const changed = { ...Object(stored), pointTarget };
  const storedState: unknown = JSON.parse(rows[0]?.snapshot ?? '{}');
  const snapshot = JSON.stringify({ ...Object(storedState), settings: changed });
  await testSql()`
    UPDATE game SET settings = ${JSON.stringify(changed)}, snapshot = ${snapshot}
    WHERE code = ${code}`;
}

export async function moveSnapshotOffRevision(code: string): Promise<void> {
  await testSql()`
    UPDATE game SET snapshot = '{"seats":[],"winner":null,"revision":-1}' WHERE code = ${code}`;
}

export const { runWithWritesToTableHeld, runSecondWhileFirstWaitsOnHold } =
  createLockHelpers(getDatabase);

export async function holdSeatRows(transaction: {
  readonly execute: (statement: string) => PromiseLike<unknown>;
}): Promise<void> {
  await transaction.execute('LOCK TABLE "seat" IN EXCLUSIVE MODE');
}

export async function openStaleAbsence(
  code: string,
  seatIndex: number,
  since: Date,
): Promise<void> {
  await testSql()`
    INSERT INTO seat_absence (game_code, seat_index, since) VALUES (${code}, ${seatIndex}, ${since})`;
}

export interface StoredRecordRow {
  readonly actorKind: string;
  readonly entryType: string;
  readonly outcomeKeys: readonly string[];
}

const storedEntrySchema = z.looseObject({ type: z.string() });
const storedActorSchema = z.looseObject({ kind: z.string() });
const storedOutcomeSchema = z.record(z.string(), z.unknown()).nullable();

export async function listStoredRecords(code: string): Promise<readonly StoredRecordRow[]> {
  const rows = await testSql()<{ actor: string; action: string; outcome: string | null }[]>`
    SELECT actor, action, outcome FROM game_action WHERE game_code = ${code} ORDER BY revision`;
  return rows.map((row) => ({
    actorKind: storedActorSchema.parse(JSON.parse(row.actor)).kind,
    entryType: storedEntrySchema.parse(JSON.parse(row.action)).type,
    outcomeKeys: Object.keys(
      storedOutcomeSchema.parse(row.outcome === null ? null : JSON.parse(row.outcome)) ?? {},
    ),
  }));
}

export async function readHostSeat(code: string): Promise<number | null> {
  const rows = await testSql()<{ host_seat: number }[]>`
    SELECT host_seat FROM game WHERE code = ${code}`;
  return rows[0]?.host_seat ?? null;
}

export async function finishGame(code: string): Promise<void> {
  await testSql()`UPDATE game SET status = 'finished' WHERE code = ${code}`;
}

export async function readGameRow(
  code: string,
): Promise<{ readonly settings: string; readonly mapSeed: string; readonly hostSeat: number }> {
  const rows = await testSql()<{ settings: string; map_seed: string; host_seat: number }[]>`
    SELECT settings, map_seed, host_seat FROM game WHERE code = ${code}`;
  const row = rows[0];
  if (row === undefined) throw new Error(`no game ${code}`);
  return { settings: row.settings, mapSeed: row.map_seed, hostSeat: row.host_seat };
}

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
