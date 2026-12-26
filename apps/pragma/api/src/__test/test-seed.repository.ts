import { sql } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import * as schema from '../database/schema';
import { assistantGrantUseTable } from '../oauth/oauth.schema';
import type { FakeConnectionRow } from './fake-spotify.core';
import { PRODUCTION_SCHEMA, readErrorCode } from './schema-boundary.core';

const TABLES_THE_SEED_KEEPS: ReadonlySet<unknown> = new Set([
  schema.appConfigTable,
  schema.vapidKeyPairTable,
  schema.authAttemptTable,
  schema.authSigningSecretTable,
  schema.authOAuthResourceTable,
]);

// @FollowsBlueprint repository-query
export async function deleteAllDomainRows(): Promise<void> {
  const database = getDatabase();
  const domainTables = Object.values(schema).filter((table) => !TABLES_THE_SEED_KEEPS.has(table));
  await Promise.all(domainTables.map((table) => database.delete(table)));
}

export interface SeedAssistantGrantRows {
  readonly client: typeof schema.authOAuthClientTable.$inferInsert;
  readonly refreshToken: typeof schema.authOAuthRefreshTokenTable.$inferInsert;
  readonly accessToken: typeof schema.authOAuthAccessTokenTable.$inferInsert;
  readonly consent: typeof schema.authOAuthConsentTable.$inferInsert;
  readonly use: typeof assistantGrantUseTable.$inferInsert;
}

export async function insertSeedAssistantGrant(rows: SeedAssistantGrantRows): Promise<void> {
  const database = getDatabase();
  await database.insert(schema.authOAuthClientTable).values(rows.client);
  await database.insert(schema.authOAuthRefreshTokenTable).values(rows.refreshToken);
  await database.insert(schema.authOAuthAccessTokenTable).values(rows.accessToken);
  await database.insert(schema.authOAuthConsentTable).values(rows.consent);
  await database.insert(assistantGrantUseTable).values(rows.use);
}

const BAND_CONNECTION_ID = 1;

export async function replaceSpotifyConnection(
  connection: FakeConnectionRow | null,
): Promise<void> {
  const database = getDatabase();
  await database.delete(schema.spotifyConnectionTable);
  if (connection === null) return;
  await database
    .insert(schema.spotifyConnectionTable)
    .values({ id: BAND_CONNECTION_ID, ...connection });
}

export async function tryReadingProductionMembers(): Promise<string | null> {
  const database = getDatabase();
  try {
    await database.execute(sql.raw(`SELECT 1 FROM "${PRODUCTION_SCHEMA}"."member" LIMIT 1`));
    return null;
  } catch (error) {
    return readErrorCode(error) || readErrorCode(Reflect.get(Object(error), 'cause'));
  }
}
