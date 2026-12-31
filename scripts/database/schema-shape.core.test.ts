import { describe, expect, it } from 'vitest';
import {
  describeSchemaShape,
  describeUnreadTables,
  readMarkedStatement,
  readSchemaShape,
} from './schema-shape.core';

const ROWS = [
  { table_name: 'member', columns: 'id, first_name' },
  { table_name: 'setlist', columns: 'id, event_at (timestamp with time zone)' },
];

// @FollowsBlueprint test-pure-unit
describe('readSchemaShape', () => {
  it('lists every table with its columns', () => {
    expect(readSchemaShape(ROWS).tables).toBe(
      'member: id, first_name\nsetlist: id, event_at (timestamp with time zone)',
    );
  });

  it('gives a mark of eight characters, which a renamed column changes', () => {
    const { mark } = readSchemaShape(ROWS);
    const renamed = readSchemaShape([{ table_name: 'member', columns: 'id, name' }, ROWS[1]]);
    expect(mark).toMatch(/^[0-9a-f]{8}$/u);
    expect(readSchemaShape(ROWS).mark).toBe(mark);
    expect(renamed.mark).not.toBe(mark);
  });

  it.each([[[]], [[{ count: '3' }]]])('refuses an answer that names no table: %j', (rows) => {
    expect(() => readSchemaShape(rows)).toThrow();
  });
});

describe('readMarkedStatement', () => {
  it('separates the mark from the statement', () => {
    expect(readMarkedStatement(['0a1b2c3d', 'SELECT', '1'])).toStrictEqual({
      mark: '0a1b2c3d',
      statement: 'SELECT 1',
    });
  });

  it.each(['SELECT 1', 'x0a1b2c3d', '0a1b2c3d4'])('finds no mark in %s', (statement) => {
    expect(readMarkedStatement([statement])).toStrictEqual({ mark: undefined, statement });
  });

  it('keeps every word of a statement that carries no mark', () => {
    expect(readMarkedStatement(['SELECT', '1'])).toStrictEqual({
      mark: undefined,
      statement: 'SELECT 1',
    });
  });

  it('finds no statement behind a mark passed alone', () => {
    expect(readMarkedStatement(['0a1b2c3d'])).toStrictEqual({ mark: '0a1b2c3d', statement: '' });
  });

  it('finds neither when nothing was passed', () => {
    expect(readMarkedStatement([])).toStrictEqual({ mark: undefined, statement: '' });
  });
});

describe('describeSchemaShape', () => {
  it('opens on the mark, so a reader who cut the tables off lost it too', () => {
    expect(
      describeSchemaShape({ mark: '0a1b2c3d', tables: 'member: id' }, 'pragma').split('\n'),
    ).toEqual([
      '0a1b2c3d is the mark of the tables pragma has in production now. A column with no type is text.',
      '',
      'member: id',
      '',
      'Write the statement from these names, then run it with the mark: APP=pragma scripts/db-read.sh <mark> "<statement>"',
    ]);
  });
});

describe('describeUnreadTables', () => {
  const shape = readSchemaShape(ROWS);

  it('lets a statement leave with the mark of the tables as they are', () => {
    expect(describeUnreadTables(shape.mark, shape)).toBeUndefined();
  });

  it('refuses a statement whose author read no table', () => {
    expect(describeUnreadTables(undefined, shape)).toContain('carries no mark');
  });

  it('refuses the mark of other tables', () => {
    expect(describeUnreadTables('0a1b2c3d', shape)).toContain('0a1b2c3d is not the mark');
  });
});
