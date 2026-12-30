/**
 * @DependsOnExternal aws-dsql
 */

import { DsqlSigner } from '@aws-sdk/dsql-signer';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres, { type Sql } from 'postgres';
import { measureOutboundCall } from '../../observability/wide-event.adapter';
import {
  buildDsqlClientOptions,
  buildLocalClientOptions,
  type ColumnTypes,
  type DsqlConnection,
} from './client-options.core';
import { measuringCallsOf, retryingConflictAbortsOf } from './conflict-abort.core';

const DATABASE_DEPENDENCY = 'database';
const DEFAULT_REGION = 'eu-west-3';

type Schema = Record<string, unknown>;

export type DatabaseOf<AppSchema extends Schema> = ReturnType<typeof drizzle<AppSchema>>;

export type TransactionOf<AppSchema extends Schema> = Parameters<
  Parameters<DatabaseOf<AppSchema>['transaction']>[0]
>[0];

export type ExecutorOf<AppSchema extends Schema> = TransactionOf<AppSchema> | DatabaseOf<AppSchema>;

function readEnv(name: string): string | undefined {
  const value = process.env[name];
  return value === undefined || value.length === 0 ? undefined : value;
}

function readDsqlConnection(): DsqlConnection | null {
  const endpoint = readEnv('DSQL_ENDPOINT');
  const schemaName = readEnv('DSQL_SCHEMA');
  const roleName = readEnv('DSQL_ROLE');
  if (endpoint === undefined || schemaName === undefined || roleName === undefined) return null;
  return { endpoint, schemaName, roleName };
}

function openClient(columnTypes: ColumnTypes): Sql {
  const connection = readDsqlConnection();
  if (connection !== null) {
    const region = readEnv('AWS_REGION') ?? DEFAULT_REGION;
    const signer = new DsqlSigner({ hostname: connection.endpoint, region });
    return postgres(
      buildDsqlClientOptions(connection, () => signer.getDbConnectAuthToken(), columnTypes),
    );
  }
  const databaseUrl = readEnv('DATABASE_URL');
  if (databaseUrl !== undefined) return postgres(databaseUrl, buildLocalClientOptions(columnTypes));
  throw new Error(
    'Database not configured: set DSQL_ENDPOINT+DSQL_SCHEMA+DSQL_ROLE or DATABASE_URL.',
  );
}

async function waitFor(milliseconds: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function openDatabase<AppSchema extends Schema>(
  schema: AppSchema,
  columnTypes: ColumnTypes,
): DatabaseOf<AppSchema> {
  const measuredClient = measuringCallsOf(
    openClient(columnTypes),
    async (call) => await measureOutboundCall(DATABASE_DEPENDENCY, call),
  );
  return drizzle(retryingConflictAbortsOf(measuredClient, waitFor), { schema });
}

/**
 * @Blueprint database-client
 * @BlueprintName Database Client Singleton
 * @BlueprintUsage Use for the one `client.ts` a repository imports to reach the database, which hands the schema of the application to the shared reader.
 * @BlueprintDescription Builds the Drizzle client once per process and caches it, choosing the DSQL connection when the endpoint and schema variables are set and the plain `DATABASE_URL` otherwise. The DSQL password is a callback rather than a value, so the signer mints a fresh token per connection instead of one that expires with the container. `ExecutorOf` widens the client to include a transaction handle, which is how a repository runs the same query inside or outside a transaction. Every statement and every transaction is retried on a DSQL conflict, OC001 included when a deploy migrates the schema under live traffic, because a refused one committed nothing. The attempts wait 100, 200, 400 then 800 ms apart, because on 2026-11-14 a schema change on the shared cluster (inferred, previews migrate and clone their schemas there) failed three immediate attempts within 61 ms, and the same container answered again 1.24 s later (measured). A statement run alone is retried by itself; a transaction is retried whole, since one of its statements alone cannot be. Both clients turn `fetch_types` off, because postgres.js otherwise sends one `pg_catalog` query on every new connection to learn the array types, 313 ms of a 716 ms first connection on DSQL; the price is that an array comes back as its text form, so an application whose schema holds arrays passes the types that read them. The DSQL client opens fewer connections than a refused statement has attempts, because each connection that has not seen a schema change refuses once, and an attempt that meets a new one each time never lands (Sentry BORSOFR-16).
 */
export function buildDatabaseReader<AppSchema extends Schema>(
  schema: AppSchema,
  columnTypes: ColumnTypes = {},
): { readonly getDatabase: () => DatabaseOf<AppSchema> } {
  let cachedDatabase: DatabaseOf<AppSchema> | null = null;
  return {
    getDatabase: () => {
      cachedDatabase ??= openDatabase(schema, columnTypes);
      return cachedDatabase;
    },
  };
}
