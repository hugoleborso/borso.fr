/**
 * @vitest-environment node
 */

import { getTableConfig, pgTable, text } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  anonymousUserColumns,
  authSigningSecretTable,
  authUserBaseColumns,
  jsonText,
  sharedAccountHandlingTables,
} from './account-handling.schema';
import { recordingPostgres } from './recording-postgres.fixture';

const everyTable = [...Object.values(sharedAccountHandlingTables), authSigningSecretTable];

// @FollowsBlueprint test-pure-unit
describe('the shared account handling tables', () => {
  it('prefixes every table with auth_ so it cannot collide with an app table', () => {
    for (const table of everyTable) {
      expect(getTableConfig(table).name).toMatch(/^auth_/u);
    }
  });

  it('declares no foreign key, which Aurora DSQL rejects', () => {
    for (const table of everyTable) {
      expect(getTableConfig(table).foreignKeys).toEqual([]);
    }
  });

  it('gives no column a default the clock fills, which the migration audit refuses', () => {
    for (const table of everyTable) {
      for (const column of getTableConfig(table).columns) {
        expect(column.defaultFn).toBeUndefined();
        expect(column.default instanceof Date).toBe(false);
      }
    }
  });

  it('holds the uniques a copy migration relies on as constraints written with the table', () => {
    const uniqueColumns = everyTable.flatMap((table) =>
      getTableConfig(table)
        .columns.filter((column) => column.isUnique)
        .map((column) => `${getTableConfig(table).name}.${column.name}`),
    );
    expect(uniqueColumns.toSorted()).toEqual([
      'auth_oauth_access_token.token',
      'auth_oauth_client.client_id',
      'auth_oauth_refresh_token.token',
      'auth_oauth_resource.identifier',
      'auth_passkey.credential_id',
      'auth_session.token',
    ]);
  });

  it('keys each table by the Better Auth model that reads it', () => {
    expect(Object.keys(sharedAccountHandlingTables).toSorted()).toEqual([
      'account',
      'oauthAccessToken',
      'oauthClient',
      'oauthClientAssertion',
      'oauthClientResource',
      'oauthConsent',
      'oauthRefreshToken',
      'oauthResource',
      'passkey',
      'session',
      'verification',
    ]);
  });
});

describe('authUserBaseColumns', () => {
  it('gives an app the columns Better Auth needs on its own auth_user table', () => {
    const authUserTable = pgTable('auth_user', { ...authUserBaseColumns(), login: text('login') });
    expect(getTableConfig(authUserTable).columns.map((column) => column.name)).toEqual([
      'id',
      'name',
      'email_verified',
      'image',
      'created_at',
      'updated_at',
      'login',
    ]);
  });
});

describe('anonymousUserColumns', () => {
  it('adds the is_anonymous flag the anonymous plugin reads, false unless the plugin sets it', () => {
    const authUserTable = pgTable('auth_user', { ...anonymousUserColumns() });
    const [column] = getTableConfig(authUserTable).columns;
    expect(column?.name).toBe('is_anonymous');
    expect(column?.notNull).toBe(true);
    expect(column?.default).toBe(false);
  });
});

describe('jsonText', () => {
  const probeTable = pgTable('auth_probe', {
    id: text('id').primaryKey(),
    scopes: jsonText('scopes'),
  });

  it('stores a value as JSON in a text column, since Aurora DSQL has no jsonb', async () => {
    const { database, statements } = recordingPostgres([[]]);
    await database.insert(probeTable).values({ id: 'p1', scopes: ['pragma', 'offline_access'] });
    expect(statements[0]?.params).toEqual(['p1', '["pragma","offline_access"]']);
    expect(getTableConfig(probeTable).columns[1]?.getSQLType()).toBe('text');
  });

  it('reads the stored JSON back as the value it was', async () => {
    const { database } = recordingPostgres([[['p1', '{"scope":"pragma"}']]]);
    expect(await database.select().from(probeTable)).toEqual([
      { id: 'p1', scopes: { scope: 'pragma' } },
    ]);
  });
});
