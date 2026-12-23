import { sql } from 'drizzle-orm';
import { getTableConfig, type PgTable } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import { getDatabase } from './client';
import * as schema from './schema';

function describeAppliedColumn(row: unknown): string {
  if (typeof row !== 'object' || row === null) return String(row);
  const tableName: unknown = 'table_name' in row ? row.table_name : null;
  const columnName: unknown = 'column_name' in row ? row.column_name : null;
  const isNullable: unknown = 'is_nullable' in row ? row.is_nullable : null;
  return `${String(tableName)}.${String(columnName)} ${String(isNullable)}`;
}

function describeDeclaredColumns(tables: readonly PgTable[]): readonly string[] {
  return tables
    .flatMap((table) => {
      const config = getTableConfig(table);
      return config.columns.map(
        (column) => `${config.name}.${column.name} ${column.notNull ? 'NO' : 'YES'}`,
      );
    })
    .toSorted();
}

// @FollowsBlueprint test-back-e2e
describe('the migrations replayed on an empty database (back-e2e)', () => {
  it('create every column the schema declares, with the same nullability, and nothing else', async () => {
    const rows = await getDatabase().execute(
      sql.raw(
        "SELECT table_name, column_name, is_nullable FROM information_schema.columns WHERE table_schema = 'public'",
      ),
    );
    const applied = [...rows].map(describeAppliedColumn).toSorted();
    expect(applied).toEqual(describeDeclaredColumns(Object.values(schema)));
  });
});
