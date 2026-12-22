import type { SchemaConnection } from './schema-connection.js';

export async function hasSchema(sql: SchemaConnection, schemaName: string): Promise<boolean> {
  const rows = await sql.unsafe<{ count: number }[]>(
    `SELECT 1 AS count FROM information_schema.schemata WHERE schema_name = '${schemaName.replace(/'/g, "''")}'`,
  );
  return rows.length > 0;
}

export async function listTablesInSchema(
  sql: SchemaConnection,
  schemaName: string,
): Promise<readonly string[]> {
  const rows = await sql.unsafe<{ table_name: string }[]>(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = '${schemaName.replace(/'/g, "''")}' AND table_type = 'BASE TABLE' ORDER BY table_name`,
  );
  return rows.map((row) => row.table_name);
}

export async function listColumns(
  sql: SchemaConnection,
  schemaName: string,
  tableName: string,
): Promise<readonly string[]> {
  const rows = await sql.unsafe<{ column_name: string }[]>(
    `SELECT column_name FROM information_schema.columns WHERE table_schema = '${schemaName.replace(/'/g, "''")}' AND table_name = '${tableName.replace(/'/g, "''")}' ORDER BY ordinal_position`,
  );
  return rows.map((row) => row.column_name);
}
