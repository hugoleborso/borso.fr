import { DsqlSigner } from '@aws-sdk/dsql-signer';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres, { type Sql } from 'postgres';
import {
  CONFLICTED_WRITE_MAX_ATTEMPTS,
  measuringCallsOf,
  retryingConflictAbortsOf,
} from '@borso/shared/persistence/database/conflict-abort';
import { measureOutboundCall } from '../helpers/observability/wide-event.adapter';
import * as schema from './schema';

const DSQL_PORT = 5432;
const DSQL_DATABASE = 'postgres';
const FEWER_CONNECTIONS_THAN_ATTEMPTS = CONFLICTED_WRITE_MAX_ATTEMPTS - 1;

const DATABASE_DEPENDENCY = 'database';

type DrizzleClient = ReturnType<typeof drizzle<typeof schema>>;
export type Database = DrizzleClient;
export type DatabaseTransaction = Parameters<Parameters<Database['transaction']>[0]>[0];
export type DatabaseExecutor = DatabaseTransaction | Database;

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
let cachedClient: Sql | null = null;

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
  return postgres({
    max: FEWER_CONNECTIONS_THAN_ATTEMPTS,
    host: config.endpoint,
    port: DSQL_PORT,
    database: DSQL_DATABASE,
    user: config.roleName,
    ssl: 'require',
    password: () => signer.getDbConnectAuthToken(),
    types: { bigint: postgres.BigInt },
    connection: { search_path: config.schemaName },
  });
}

async function waitFor(milliseconds: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function createLocalClient(config: LocalConfig): Sql {
  return postgres(config.databaseUrl, { types: { bigint: postgres.BigInt } });
}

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
  cachedClient = client;
  const measuredClient = measuringCallsOf(
    client,
    async (call) => await measureOutboundCall(DATABASE_DEPENDENCY, call),
  );
  cachedDatabase = drizzle(retryingConflictAbortsOf(measuredClient, waitFor), { schema });
  return cachedDatabase;
}

export function resetDatabaseForTests(): void {
  cachedDatabase = null;
  void cachedClient?.end({ timeout: 1 });
  cachedClient = null;
}
