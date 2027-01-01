/**
 * @DependsOnExternal aws-dsql
 */

import { DsqlSigner } from '@aws-sdk/dsql-signer';
import { getTableName } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres, {
  type PendingQuery,
  type Row,
  type RowList,
  type Sql,
  type TransactionSql,
} from 'postgres';
import { measureOutboundRead } from '../../observability/wide-event.adapter';
import {
  buildDsqlClientOptions,
  buildLocalClientOptions,
  type ColumnTypes,
  type DsqlConnection,
} from './client-options.core';
import { sendingNothingOnClosedConnections } from './closed-connection.adapter';
import {
  measuringCallsOf,
  retryingConflictAbortsOf,
  type RetriedStatement,
  type SingleConnection,
  type TransactionStatement,
} from './conflict-abort.core';
import { buildUniqueKeys, takingKeysFirst } from './key-order.adapter';

const DATABASE_DEPENDENCY = 'database';
const DEFAULT_REGION = 'eu-west-3';
const SECONDS_TO_CLOSE = 1;

type Schema = Record<string, unknown>;

interface RetriedTransaction {
  readonly unsafe: (
    ...statement: Parameters<TransactionSql['unsafe']>
  ) => TransactionStatement<RowList<Row[]>, Awaited<ReturnType<PendingQuery<Row[]>['values']>>>;
}

export interface RetriedClient {
  readonly options: Sql['options'];
  readonly end: Sql['end'];
  readonly unsafe: (statement: string) => RetriedStatement<RowList<Row[]>, unknown>;
  readonly begin: <Answer>(
    mode: string,
    work: (transaction: RetriedTransaction) => Promise<Answer>,
  ) => Promise<Answer>;
}

export type DatabaseOf<AppSchema extends Schema> = PostgresJsDatabase<AppSchema> & {
  readonly $client: RetriedClient;
};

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

function openClient(applicationTypes: ColumnTypes, size: { readonly max?: number } = {}): Sql {
  const columnTypes = { ...applicationTypes, bigint: postgres.BigInt };
  const connection = readDsqlConnection();
  if (connection !== null) {
    const region = readEnv('AWS_REGION') ?? DEFAULT_REGION;
    const signer = new DsqlSigner({ hostname: connection.endpoint, region });
    return postgres({
      ...buildDsqlClientOptions(connection, () => signer.getDbConnectAuthToken(), columnTypes),
      ...size,
    });
  }
  const databaseUrl = readEnv('DATABASE_URL');
  if (databaseUrl !== undefined) {
    return postgres(databaseUrl, { ...buildLocalClientOptions(columnTypes), ...size });
  }
  throw new Error(
    'Database not configured: set DSQL_ENDPOINT+DSQL_SCHEMA+DSQL_ROLE or DATABASE_URL.',
  );
}

async function waitFor(milliseconds: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function measuringCallsOfOneClient(client: Sql): Sql {
  return measuringCallsOf(
    sendingNothingOnClosedConnections(client),
    async (call) => await measureOutboundRead(DATABASE_DEPENDENCY, call),
  );
}

function openSingleConnection(columnTypes: ColumnTypes, pool: Sql): SingleConnection<Sql> {
  const client = openClient(columnTypes, { max: 1 });
  Object.assign(client.options.parsers, pool.options.parsers);
  Object.assign(client.options.serializers, pool.options.serializers);
  return {
    client: measuringCallsOfOneClient(client),
    close: async () => {
      await client.end({ timeout: SECONDS_TO_CLOSE });
    },
  };
}

function openDatabase<AppSchema extends Schema>(
  schema: AppSchema,
  columnTypes: ColumnTypes,
  requestKeyTables: readonly PgTable[],
): DatabaseOf<AppSchema> {
  const pool = openClient(columnTypes);
  const client = takingKeysFirst(
    retryingConflictAbortsOf(measuringCallsOfOneClient(pool), {
      openConnection: () => openSingleConnection(columnTypes, pool),
      wait: waitFor,
    }),
    {
      uniqueKeys: buildUniqueKeys(schema),
      requestKeyTables: new Set(requestKeyTables.map(getTableName)),
    },
  );
  return drizzle(client, { schema });
}

/**
 * @Blueprint database-client
 * @BlueprintName Database Client Singleton
 * @BlueprintUsage Use for the one `client.ts` a repository imports to reach the database, which hands the schema of the application to the shared reader.
 * @BlueprintDescription Builds the Drizzle client once per process and caches it, choosing the DSQL connection when the endpoint and schema variables are set and the plain `DATABASE_URL` otherwise. The DSQL password is a callback rather than a value, so the signer mints a fresh token per connection instead of one that expires with the container. `ExecutorOf` widens the client to include a transaction handle, which is how a repository runs the same query inside or outside a transaction. Every statement and every transaction Aurora DSQL refuses (40001) runs again, a transaction whole, because a refused one committed nothing. A transaction is judged on the first refusal the database gave it, before its commit, so an error the application catches, replaces or answers with a retry of its own hides nothing. A write that lost to another write (OC000) waits 100, 200, 400 then 800 ms for the other one to end. A schema change (OC001) needs no wait, because the refusal belongs to the connection: each one opened before the change refuses its next statement once, however long ago the change ended. So the statement runs again at once, and after a second outdated connection on one opened for it, which holds the new schema. The `$client` it hands out holds `unsafe`, `begin`, `options` and `end` alone: every other way postgres.js sends a statement, such as a tagged template, `file` or `reserve`, leaves through the pool without that retry, so it is absent from the type and from the object. A statement of a transaction can be awaited, read with `values` or stopped with `cancel`, and nothing else: the page by page `cursor` and the streams `readable` and `writable` hand a refusal to the caller without the client hearing it. Both clients turn `fetch_types` off, because postgres.js otherwise sends one `pg_catalog` query on every new connection to learn the array types, 313 ms of a 716 ms first connection on DSQL; the price is that an array comes back as its text form, so an application whose schema holds arrays passes the types that read them. Within one request, a row looked for under a unique key of the schema and not found is inserted before any other table is written and before any outside call, or the client refuses the insert with `KeyTakenLastError`: two sends of that key at once would both do the work. An application whose requests each take one key for all they do, as a Talos batch does, names the table of that key in `requestKeyTables`: once it is taken, the other rows may be inserted late.
 */
export function buildDatabaseReader<AppSchema extends Schema>(
  schema: AppSchema,
  columnTypes: ColumnTypes = {},
  requestKeyTables: readonly PgTable[] = [],
): { readonly getDatabase: () => DatabaseOf<AppSchema> } {
  let cachedDatabase: DatabaseOf<AppSchema> | null = null;
  return {
    getDatabase: () => {
      cachedDatabase ??= openDatabase(schema, columnTypes, requestKeyTables);
      return cachedDatabase;
    },
  };
}
