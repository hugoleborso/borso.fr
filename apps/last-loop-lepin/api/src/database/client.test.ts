/**
 * @vitest-environment node
 */

import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
