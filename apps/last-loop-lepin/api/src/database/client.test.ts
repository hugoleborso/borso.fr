/**
 * @vitest-environment node
 */

import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import postgres from 'postgres';
import { retryingConflictAbortsOf } from '@borso/shared/persistence/database/conflict-abort';
import { getDatabase, resetDatabaseForTests } from './client';

// @FollowsBlueprint test-node-adapter
describe('database/client', () => {
  it('throws a clear error when no connection env is configured', () => {
    const databaseUrl = process.env.DATABASE_URL;
    const dsqlEndpoint = process.env.DSQL_ENDPOINT;
    delete process.env.DATABASE_URL;
    delete process.env.DSQL_ENDPOINT;
    resetDatabaseForTests();
    try {
      expect(() => getDatabase()).toThrow(/Database not configured/);
    } finally {
      if (databaseUrl !== undefined) process.env.DATABASE_URL = databaseUrl;
      if (dsqlEndpoint !== undefined) process.env.DSQL_ENDPOINT = dsqlEndpoint;
      resetDatabaseForTests();
    }
  });

  it('returns a singleton client across calls when DATABASE_URL is set', () => {
    const first = getDatabase();
    const second = getDatabase();
    expect(first).toBe(second);
  });

  it('rebuilds the client after resetDatabaseForTests()', () => {
    const first = getDatabase();
    resetDatabaseForTests();
    const second = getDatabase();
    expect(second).not.toBe(first);
  });
});

const CREATE_PROBE = sql.raw(`
  CREATE OR REPLACE FUNCTION schema_changed_once() RETURNS integer AS $$
  BEGIN
    IF nextval('schema_change_probe') = 1 THEN
      RAISE EXCEPTION 'schema has been updated by another transaction (OC001)' USING ERRCODE = '40001';
    END IF;
    RETURN 1;
  END
  $$ LANGUAGE plpgsql
`);

describe('a statement that loses to a deploy migration (back-e2e)', () => {
  beforeAll(async () => {
    await getDatabase().execute(sql.raw('CREATE SEQUENCE IF NOT EXISTS schema_change_probe'));
    await getDatabase().execute(CREATE_PROBE);
  });

  afterAll(async () => {
    await getDatabase().execute(sql.raw('DROP FUNCTION IF EXISTS schema_changed_once()'));
    await getDatabase().execute(sql.raw('DROP SEQUENCE IF EXISTS schema_change_probe'));
  });

  it('answers on its second run instead of failing the request', async () => {
    const rows = await getDatabase().execute(sql.raw('SELECT schema_changed_once() AS answer'));
    expect(rows[0]).toEqual({ answer: 1 });
  });

  it('runs a transaction that lost to a deploy migration again, whole', async () => {
    await getDatabase().execute(sql.raw("SELECT setval('schema_change_probe', 1, false)"));
    let runs = 0;
    const answer = await getDatabase().transaction(async (transaction) => {
      runs += 1;
      const rows = await transaction.execute(sql.raw('SELECT schema_changed_once() AS answer'));
      return rows[0];
    });
    expect(answer).toEqual({ answer: 1 });
    expect(runs).toBe(2);
  });
});

const REFUSED_SESSION_LOCK = 4242;

const CREATE_STALE_SESSION_PROBE = sql.raw(`
  CREATE OR REPLACE FUNCTION refuse_each_session_once() RETURNS integer AS $$
  BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM pg_locks
      WHERE locktype = 'advisory' AND pid = pg_backend_pid() AND objid = ${REFUSED_SESSION_LOCK}
    ) THEN
      PERFORM pg_advisory_lock_shared(${REFUSED_SESSION_LOCK});
      RAISE EXCEPTION 'schema has been updated by another transaction (OC001)' USING ERRCODE = '40001';
    END IF;
    RETURN 1;
  END
  $$ LANGUAGE plpgsql
`);

const READ_STALE_SESSION_PROBE = 'SELECT refuse_each_session_once() AS answer';

function readDsqlPoolSize(): number {
  vi.stubEnv('DSQL_ENDPOINT', 'cluster.dsql.test');
  vi.stubEnv('DSQL_SCHEMA', 'prod');
  vi.stubEnv('DSQL_ROLE', 'app');
  resetDatabaseForTests();
  try {
    return getDatabase().$client.options.max;
  } finally {
    vi.unstubAllEnvs();
    resetDatabaseForTests();
  }
}

async function openPoolOfStaleSessions() {
  const poolSize = readDsqlPoolSize();
  const pool = postgres(process.env.DATABASE_URL ?? '', { max: poolSize });
  await Promise.all(
    Array.from({ length: poolSize }, async () => await pool.unsafe('SELECT pg_sleep(0.05)')),
  );
  return retryingConflictAbortsOf(pool, async () => await Promise.resolve());
}

describe('a production-sized pool whose every session missed a deploy migration (back-e2e)', () => {
  beforeAll(async () => {
    await getDatabase().execute(CREATE_STALE_SESSION_PROBE);
  });

  afterAll(async () => {
    await getDatabase().execute(sql.raw('DROP FUNCTION IF EXISTS refuse_each_session_once()'));
  });

  it('answers a read before its attempts run out', async () => {
    const pool = await openPoolOfStaleSessions();
    try {
      expect(await pool.unsafe(READ_STALE_SESSION_PROBE)).toEqual([{ answer: 1 }]);
    } finally {
      await pool.end();
    }
  });

  it('commits a transaction before its attempts run out', async () => {
    const pool = await openPoolOfStaleSessions();
    try {
      const rows = await pool.begin(
        async (transaction) => await transaction.unsafe(READ_STALE_SESSION_PROBE),
      );
      expect(rows).toEqual([{ answer: 1 }]);
    } finally {
      await pool.end();
    }
  });
});
