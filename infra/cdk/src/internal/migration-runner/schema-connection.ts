import { DsqlSigner } from '@aws-sdk/dsql-signer';
import postgres from 'postgres';
import { runRetryingConcurrencyConflicts } from './concurrency-retry.js';

const PG_USER = 'admin';
const PG_DATABASE = 'postgres';
const PG_PORT = 5432;

export interface SchemaConnection {
  readonly unsafe: <Rows extends object[] = Record<string, unknown>[]>(
    query: string,
    parameters?: string[],
  ) => Promise<Rows>;
  readonly end: postgres.Sql['end'];
}

export async function connect(hostname: string, region: string): Promise<SchemaConnection> {
  const sql = postgres({
    host: hostname,
    port: PG_PORT,
    user: PG_USER,
    password: await new DsqlSigner({ hostname, region }).getDbConnectAdminAuthToken(),
    database: PG_DATABASE,
    ssl: 'require',
    max: 1,
    prepare: false,
  });
  return {
    unsafe: async <Rows extends object[]>(query: string, parameters?: string[]) =>
      runRetryingConcurrencyConflicts(async () => sql.unsafe<Rows>(query, parameters)),
    end: async (options) => sql.end(options),
  };
}
