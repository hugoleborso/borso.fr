import { createHash } from 'node:crypto';
import { z } from 'zod';

const TABLE_MARK_LENGTH = 8;
const LEADING_MARK = /^([0-9a-f]{8})(?: |$)/u;
const LINE_BREAK = '\n';

export const SHAPE_QUERY = `SELECT table_name, string_agg(CASE data_type WHEN 'text' THEN column_name ELSE column_name || ' (' || data_type || ')' END, ', ' ORDER BY ordinal_position) AS columns FROM information_schema.columns WHERE table_schema = current_schema() GROUP BY table_name ORDER BY table_name`;

const shapeRowsSchema = z
  .array(z.object({ table_name: z.string(), columns: z.string() }))
  .nonempty();

export interface SchemaShape {
  readonly mark: string;
  readonly tables: string;
}

export interface MarkedStatement {
  readonly mark: string | undefined;
  readonly statement: string;
}

// @FollowsBlueprint utils-pure-module
export function readSchemaShape(rows: readonly unknown[]): SchemaShape {
  const tables = shapeRowsSchema
    .parse(rows)
    .map(({ table_name: name, columns }) => `${name}: ${columns}`)
    .join(LINE_BREAK);
  const mark = createHash('sha256').update(tables).digest('hex').slice(0, TABLE_MARK_LENGTH);
  return { mark, tables };
}

export function readMarkedStatement(words: readonly string[]): MarkedStatement {
  const passed = words.join(' ');
  return {
    mark: LEADING_MARK.exec(passed)?.[1],
    statement: passed.replace(LEADING_MARK, ''),
  };
}

export function describeSchemaShape({ mark, tables }: SchemaShape, app: string): string {
  return [
    `${mark} is the mark of the tables ${app} has in production now. A column with no type is text.`,
    '',
    tables,
    '',
    `Write the statement from these names, then run it with the mark: APP=${app} scripts/db-read.sh <mark> "<statement>"`,
  ].join(LINE_BREAK);
}

export function describeUnreadTables(
  mark: string | undefined,
  shape: SchemaShape,
): string | undefined {
  if (mark === shape.mark) return undefined;
  return mark === undefined
    ? 'refused before it left: the statement carries no mark, so its names may be guesses. Read the tables above.'
    : `refused before it left: ${mark} is not the mark of these tables, which may have changed since. Read them above.`;
}
