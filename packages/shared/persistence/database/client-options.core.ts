import type { PostgresType } from 'postgres';

const DSQL_PORT = 5432;
const DSQL_DATABASE = 'postgres';

export interface DsqlConnection {
  readonly endpoint: string;
  readonly schemaName: string;
  readonly roleName: string;
}

export type ReadPassword = () => Promise<string>;

export type ColumnTypes = Readonly<Record<string, PostgresType>>;

// @FollowsBlueprint core-decision
export function buildLocalClientOptions(columnTypes: ColumnTypes) {
  return { types: { ...columnTypes }, fetch_types: false };
}

export function buildDsqlClientOptions(
  connection: DsqlConnection,
  readPassword: ReadPassword,
  columnTypes: ColumnTypes,
) {
  return {
    ...buildLocalClientOptions(columnTypes),
    host: connection.endpoint,
    port: DSQL_PORT,
    database: DSQL_DATABASE,
    user: connection.roleName,
    ssl: 'require' as const,
    password: readPassword,
    connection: { search_path: connection.schemaName },
  };
}
