import { z } from 'zod';
import { parseJsonOrNull } from '../helpers/json/json.core';
import { isStoredTableName, STORED_TABLE_NAMES, type StoredTableName } from './memory-changes.core';

const MEBIBYTE = 1_048_576;
const MAXIMUM_PAGE_MEBIBYTES = 2;
export const MAXIMUM_PAGE_BYTES = MAXIMUM_PAGE_MEBIBYTES * MEBIBYTE;

const keyValueSchema = z.union([z.string(), z.number()]);
const KEY_SCHEMA_BY_COLUMN_TYPE: ReadonlyMap<string, z.ZodType> = new Map<string, z.ZodType>([
  ['PgText', z.string().refine((text) => !text.includes('\0'))],
  ['PgInteger', z.int32()],
  ['PgUUID', z.guid()],
]);
const cursorSchema = z.tuple([z.custom<StoredTableName>(isStoredTableName)], keyValueSchema);

export type ExportKey = readonly z.infer<typeof keyValueSchema>[];

export interface ExportCursor {
  readonly tableName: StoredTableName;
  readonly afterKey: ExportKey;
}

export interface ExportPage {
  readonly exportedAt: string;
  readonly tables: Readonly<Record<string, readonly Record<string, unknown>[]>>;
  readonly next: string | null;
}

export const START_OF_EXPORT: ExportCursor = { tableName: 'memory_entity', afterKey: [] };

export function formatExportCursor(cursor: ExportCursor): string {
  return JSON.stringify([cursor.tableName, ...cursor.afterKey]);
}

// @FollowsBlueprint core-parse-untrusted
export function parseExportCursor(text: string): ExportCursor | null {
  const cursor = cursorSchema.safeParse(parseJsonOrNull(text));
  if (!cursor.success) return null;
  const [tableName, ...afterKey] = cursor.data;
  return { tableName, afterKey };
}

export function listCursorsFrom(cursor: ExportCursor): ExportCursor[] {
  const laterTables = STORED_TABLE_NAMES.slice(STORED_TABLE_NAMES.indexOf(cursor.tableName) + 1);
  return [cursor, ...laterTables.map((tableName) => ({ tableName, afterKey: [] }))];
}

interface KeyCandidate {
  readonly name: string;
  readonly primary: boolean;
}

export function selectKeyColumns<Column extends KeyCandidate>(
  columnsByField: Readonly<Record<string, Column>>,
  compositeKeyNames: ReadonlySet<string>,
): [string, Column][] {
  return Object.entries(columnsByField).filter(
    ([, column]) => column.primary || compositeKeyNames.has(column.name),
  );
}

export function readRowKey(
  keyFields: readonly string[],
  row: Readonly<Record<string, unknown>>,
): ExportKey {
  return keyFields.map((field) => keyValueSchema.parse(row[field]));
}

export function isKeyOfColumns(columnTypes: readonly string[], key: ExportKey): boolean {
  if (key.length === 0) return true;
  return (
    key.length === columnTypes.length &&
    columnTypes.every(
      (columnType, position) =>
        KEY_SCHEMA_BY_COLUMN_TYPE.get(columnType)?.safeParse(key[position]).success === true,
    )
  );
}

export function isRowOverflowing(pageBytes: number, rowBytes: number): boolean {
  return pageBytes > 0 && pageBytes + rowBytes > MAXIMUM_PAGE_BYTES;
}
