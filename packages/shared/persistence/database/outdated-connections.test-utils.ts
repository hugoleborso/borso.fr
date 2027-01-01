import type { RetriedClient } from './database-reader.client';

const REFRESHED_CONNECTIONS = 4242;

const STAND_IN = `
  DO $$ BEGIN
    IF to_regclass('stand_in_schema_change') IS NULL THEN
      CREATE TABLE stand_in_schema_change (
        version integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        changed_at timestamptz NOT NULL DEFAULT clock_timestamp()
      );
    END IF;
  END $$;
  CREATE OR REPLACE FUNCTION read_as_dsql() RETURNS integer AS $$
  DECLARE
    latest stand_in_schema_change := (
      SELECT change FROM stand_in_schema_change change ORDER BY version DESC LIMIT 1
    );
  BEGIN
    IF latest.changed_at > (SELECT backend_start FROM pg_stat_activity WHERE pid = pg_backend_pid())
      AND NOT EXISTS (
        SELECT 1 FROM pg_locks
        WHERE locktype = 'advisory' AND pid = pg_backend_pid()
          AND classid = ${REFRESHED_CONNECTIONS} AND objid = latest.version
      )
    THEN
      PERFORM pg_advisory_lock_shared(${REFRESHED_CONNECTIONS}, latest.version);
      RAISE EXCEPTION 'schema has been updated by another transaction (OC001)' USING ERRCODE = '40001';
    END IF;
    RETURN 1;
  END
  $$ LANGUAGE plpgsql`;

export const CHANGE_SCHEMA_AS_DSQL = 'INSERT INTO stand_in_schema_change DEFAULT VALUES';
export const READ_AS_DSQL = 'SELECT read_as_dsql() AS answer';

export async function changeSchemaUnderEveryConnection(client: RetriedClient): Promise<void> {
  await client.unsafe(STAND_IN);
  const connections = Array.from({ length: client.options.max }, async () => {
    await client.unsafe('SELECT pg_sleep(0.05)');
  });
  await Promise.all(connections);
  await client.unsafe(CHANGE_SCHEMA_AS_DSQL);
}
