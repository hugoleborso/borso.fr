import { describe, expect, it } from 'vitest';
import {
  isKeyOfColumns,
  isRowOverflowing,
  formatExportCursor,
  listCursorsFrom,
  MAXIMUM_PAGE_BYTES,
  parseExportCursor,
  readRowKey,
  selectKeyColumns,
  START_OF_EXPORT,
} from './memory-export.core';

// @FollowsBlueprint test-pure-unit
describe('the export cursor', () => {
  it.each([
    { tableName: 'memory_alias' as const, afterKey: ['second-brain/a', 'alias', 'élodie'] },
    { tableName: 'memory_focus_item' as const, afterKey: [3] },
    { tableName: 'memory_event' as const, afterKey: [] },
  ])('reads back what it wrote: %o', (cursor) => {
    expect(parseExportCursor(formatExportCursor(cursor))).toEqual(cursor);
  });

  it.each([
    '',
    'memory_event',
    '[]',
    '["passkey"]',
    '["toString"]',
    '["memory_event",null]',
    '[["memory_event"]]',
    '[3]',
  ])('refuses %s', (text) => {
    expect(parseExportCursor(text)).toBeNull();
  });
});

describe('listCursorsFrom', () => {
  it('walks every table from the start of the export', () => {
    const tableNames = listCursorsFrom(START_OF_EXPORT).map((cursor) => cursor.tableName);
    expect(tableNames).toHaveLength(17);
    expect(tableNames[0]).toBe('memory_entity');
    expect(tableNames.at(-1)).toBe('memory_change_batch');
  });

  it('starts inside the table of the cursor and at the top of each later one', () => {
    expect(listCursorsFrom({ tableName: 'memory_event', afterKey: ['e1'] })).toEqual([
      { tableName: 'memory_event', afterKey: ['e1'] },
      { tableName: 'memory_change_batch', afterKey: [] },
    ]);
  });
});

describe('isRowOverflowing', () => {
  it('fills a page up to two mebibytes', () => {
    expect(MAXIMUM_PAGE_BYTES).toBe(2_097_152);
    expect(isRowOverflowing(MAXIMUM_PAGE_BYTES - 10, 10)).toBe(false);
    expect(isRowOverflowing(MAXIMUM_PAGE_BYTES - 10, 11)).toBe(true);
  });

  it('lets a page hold one row larger than itself, so the export always moves on', () => {
    expect(isRowOverflowing(0, MAXIMUM_PAGE_BYTES + 1)).toBe(false);
  });
});

describe('the key of a row', () => {
  const COLUMNS = {
    entitySlug: { name: 'entity_slug', primary: false },
    kind: { name: 'kind', primary: false },
    value: { name: 'value', primary: false },
  };

  it('is the primary column, or the columns of a composite key in their order', () => {
    const id = { name: 'id', primary: true };
    expect(selectKeyColumns({ ...COLUMNS, id }, new Set())).toEqual([['id', id]]);
    expect(selectKeyColumns(COLUMNS, new Set(['kind', 'entity_slug']))).toEqual([
      ['entitySlug', COLUMNS.entitySlug],
      ['kind', COLUMNS.kind],
    ]);
  });

  it('reads its values from the row, numbers kept as numbers', () => {
    expect(readRowKey(['slug', 'rank'], { rank: 3, slug: 'a', body: 'b' })).toEqual(['a', 3]);
  });

  it('refuses a row without its key rather than losing its place', () => {
    expect(() => readRowKey(['slug'], { body: 'b' })).toThrow();
  });
});

describe('isKeyOfColumns', () => {
  const UUID = '0b9a9b27-2774-7dba-8114-54497612e5f7';

  it.each([
    [['PgText'], ['a']],
    [['PgText'], []],
    [['PgInteger'], [3]],
    [['PgUUID'], [UUID]],
    [
      ['PgText', 'PgText', 'PgText'],
      ['a', 'alias', 'b'],
    ],
  ])('lets a key of its columns through: %j %j', (columnTypes, key) => {
    expect(isKeyOfColumns(columnTypes, key)).toBe(true);
  });

  it.each([
    [['PgText'], [3]],
    [['PgText'], ['a\0b']],
    [['PgInteger'], ['abc']],
    [['PgInteger'], [1.5]],
    [['PgInteger'], [3_000_000_000]],
    [['PgUUID'], ['e1']],
    [['PgText'], ['a', 'b']],
    [['PgText', 'PgText'], ['a']],
    [
      ['PgText', 'PgInteger'],
      ['a', 'b'],
    ],
    [['PgBytea'], ['a']],
  ])('refuses a key its columns cannot hold: %j %j', (columnTypes, key) => {
    expect(isKeyOfColumns(columnTypes, key)).toBe(false);
  });
});
