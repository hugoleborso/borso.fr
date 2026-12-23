/**
 * @DependsOnExternal aws-dsql
 */

import { DsqlSigner } from '@aws-sdk/dsql-signer';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres, { type Sql } from 'postgres';
import { retryingConflictAbortsOf } from '@borso/shared/persistence/database/conflict-abort';
import { buildDsqlClientOptions, buildLocalClientOptions } from './client-options.core';
import * as schema from './schema';

type DrizzleClient = ReturnType<typeof drizzle<typeof schema>>;
export type Database = DrizzleClient;

interface DatabaseConfig {
  readonly endpoint: string;
  readonly schemaName: string;
  readonly roleName: string;
  readonly region: string;
}

interface LocalConfig {
  readonly databaseUrl: string;
}

let cachedDatabase: Database | null = null;

function readEnv(name: string): string | undefined {
  const value = process.env[name];
  return value === undefined || value.length === 0 ? undefined : value;
}

function readDsqlConfig(): DatabaseConfig | null {
  const endpoint = readEnv('DSQL_ENDPOINT');
  const schemaName = readEnv('DSQL_SCHEMA');
  const roleName = readEnv('DSQL_ROLE');
  const region = readEnv('AWS_REGION') ?? 'eu-west-3';
  if (endpoint === undefined || schemaName === undefined || roleName === undefined) return null;
  return { endpoint, schemaName, roleName, region };
}

function readLocalConfig(): LocalConfig | null {
  const databaseUrl = readEnv('DATABASE_URL');
  if (databaseUrl === undefined) return null;
  return { databaseUrl };
}

function createDsqlClient(config: DatabaseConfig): Sql {
  const signer = new DsqlSigner({ hostname: config.endpoint, region: config.region });
  return postgres(buildDsqlClientOptions(config, () => signer.getDbConnectAuthToken()));
}

async function waitFor(milliseconds: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function createLocalClient(config: LocalConfig): Sql {
  return postgres(config.databaseUrl, buildLocalClientOptions());
}

type ConnectionReader = Pick<Database, 'select'>;

export async function readOnOneConnection<Rows>(
  read: (reader: ConnectionReader) => Promise<Rows>,
): Promise<Rows> {
  const client = getDatabase().$client;
  const connection = await client.reserve();
  try {
    const { options } = client;
    const connectionClient = Object.assign(connection, { options });
    return await read(drizzle(retryingConflictAbortsOf(connectionClient, waitFor), { schema }));
  } finally {
    connection.release();
  }
}

// @FollowsBlueprint database-client
export function getDatabase(): Database {
  if (cachedDatabase !== null) return cachedDatabase;
  const dsql = readDsqlConfig();
  const local = readLocalConfig();
  const client =
    dsql === null ? (local === null ? null : createLocalClient(local)) : createDsqlClient(dsql);
  if (client === null) {
    throw new Error(
      'Database not configured: set DSQL_ENDPOINT+DSQL_SCHEMA+DSQL_ROLE or DATABASE_URL.',
    );
  }
  cachedDatabase = drizzle(retryingConflictAbortsOf(client, waitFor), { schema });
  return cachedDatabase;
}
