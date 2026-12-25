import { and, asc, eq, getTableColumns, gt, or } from 'drizzle-orm';
import { getTableConfig, type PgColumn } from 'drizzle-orm/pg-core';
import { getDatabase } from '../database/client';
import { type ExportKey, selectKeyColumns } from './memory-export.core';
import { MEMORY_TABLES, type MemoryTableName } from './memory.repository';

function listKeyColumns(tableName: MemoryTableName) {
  const table = MEMORY_TABLES[tableName];
  const compositeKeyNames = getTableConfig(table).primaryKeys.flatMap((key) =>
    key.columns.map((column) => column.name),
  );
  return selectKeyColumns<PgColumn>(getTableColumns(table), new Set(compositeKeyNames));
}

export function listKeyFields(tableName: MemoryTableName): string[] {
  return listKeyColumns(tableName).map(([field]) => field);
}

export function listKeyColumnTypes(tableName: MemoryTableName): string[] {
  return listKeyColumns(tableName).map(([, column]) => column.columnType);
}

function isAfterKey(columns: readonly PgColumn[], afterKey: ExportKey) {
  return or(
    ...afterKey.map((keyValue, position) =>
      and(
        ...columns.slice(0, position).map((column, index) => eq(column, afterKey[index])),
        ...columns.slice(position, position + 1).map((column) => gt(column, keyValue)),
      ),
    ),
  );
}

// @FollowsBlueprint repository-query
export async function listTableRowsAfter(
  tableName: MemoryTableName,
  afterKey: ExportKey,
  limit: number,
): Promise<unknown[]> {
  const keyColumns = listKeyColumns(tableName).map(([, column]) => column);
  return await getDatabase()
    .select()
    .from(MEMORY_TABLES[tableName])
    .where(isAfterKey(keyColumns, afterKey))
    .orderBy(...keyColumns.map((column) => asc(column)))
    .limit(limit);
}
