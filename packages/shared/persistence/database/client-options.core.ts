import postgres, { type PostgresType } from 'postgres';
import { CONFLICTED_WRITE_MAX_ATTEMPTS } from './conflict-abort.core';

const DSQL_PORT = 5432;
const DSQL_DATABASE = 'postgres';
const FEWER_CONNECTIONS_THAN_ATTEMPTS = CONFLICTED_WRITE_MAX_ATTEMPTS - 1;

export interface DsqlConnection {
  readonly endpoint: string;
  readonly schemaName: string;
  readonly roleName: string;
}

export type ReadPassword = () => Promise<string>;

export type ColumnTypes = Readonly<Record<string, PostgresType>>;

// @FollowsBlueprint core-decision
export function buildLocalClientOptions(columnTypes: ColumnTypes) {
  return { types: { ...columnTypes, bigint: postgres.BigInt }, fetch_types: false };
}

export function buildDsqlClientOptions(
  connection: DsqlConnection,
  readPassword: ReadPassword,
  columnTypes: ColumnTypes,
) {
  return {
    ...buildLocalClientOptions(columnTypes),
    max: FEWER_CONNECTIONS_THAN_ATTEMPTS,
    host: connection.endpoint,
    port: DSQL_PORT,
    database: DSQL_DATABASE,
    user: connection.roleName,
    ssl: 'require' as const,
    password: readPassword,
    connection: { search_path: connection.schemaName },
  };
}
