import { readdirSync, readFileSync } from 'node:fs';
import { sql } from 'drizzle-orm';
import { getTableConfig, type PgTable } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

const journalSchema = z.object({ entries: z.array(z.object({ tag: z.string() })) });
const appliedColumnsSchema = z.array(
  z.object({ table_name: z.string(), column_name: z.string(), is_nullable: z.string() }),
);

const CREATE_TABLE_PATTERN =
  /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?"?(\w+)"?\s*\(([\s\S]*?)\);/gi;
const COLUMN_LINE_PATTERN = /^\s*"?(\w+)"?\s+[\w()\s]+DEFAULT\s+now\(\)/i;
const ADD_COLUMN_PATTERN =
  /ALTER\s+TABLE\s+"?(\w+)"?\s+ADD\s+COLUMN\s+(?:IF\s+NOT\s+EXISTS\s+)?"?(\w+)"?[\w()\s]*DEFAULT\s+now\(\)/gi;

function listNowDefaults(migration: string): readonly string[] {
  const created = [...migration.matchAll(CREATE_TABLE_PATTERN)].flatMap(([, table, body = '']) =>
    body.split(/,\s*\n/).flatMap((line) => {
      const column = COLUMN_LINE_PATTERN.exec(line)?.[1];
      return column === undefined ? [] : [`${String(table)}.${column}`];
    }),
  );
  const added = [...migration.matchAll(ADD_COLUMN_PATTERN)].map(
    ([, table, column]) => `${String(table)}.${String(column)}`,
  );
  return [...created, ...added];
}

function listMigrationFiles(folder: URL): readonly string[] {
  const files = readdirSync(folder).filter((name) => name.endsWith('.sql'));
  expect(files.length).toBeGreaterThan(0);
  return files.toSorted();
}

export function auditMigrations(
  auditUrl: string,
  columnsAllowedToDefaultToNow: readonly string[],
): void {
  it('lets a column default to now() only where the application allows it, and allows no other', () => {
    const folder = new URL('migrations/', auditUrl);
    const found = listMigrationFiles(folder).flatMap((file) =>
      listNowDefaults(readFileSync(new URL(file, folder), 'utf8')),
    );
    expect([...new Set(found)].toSorted()).toEqual(columnsAllowedToDefaultToNow.toSorted());
  });
}

export function auditMigrationJournal(auditUrl: string): void {
  it('finds exactly the migrations the journal lists', () => {
    const folder = new URL('migrations/', auditUrl);
    const journal: unknown = JSON.parse(
      readFileSync(new URL('meta/_journal.json', folder), 'utf8'),
    );
    const listed = journalSchema.parse(journal).entries.map(({ tag }) => `${tag}.sql`);
    expect(listMigrationFiles(folder)).toEqual(listed.toSorted());
  });
}

interface AppliedDatabase {
  readonly execute: (query: ReturnType<typeof sql.raw>) => PromiseLike<Iterable<unknown>>;
}

export function auditAppliedMigrations(
  getDatabase: () => AppliedDatabase,
  schema: Readonly<Record<string, PgTable>>,
): void {
  describe('the migrations replayed on an empty database (back-e2e)', () => {
    it('create every column the schema declares, with the same nullability, and nothing else', async () => {
      const rows = await getDatabase().execute(
        sql.raw(
          "SELECT table_name, column_name, is_nullable FROM information_schema.columns WHERE table_schema = 'public'",
        ),
      );
      const applied = appliedColumnsSchema
        .parse([...rows])
        .map((row) => `${row.table_name}.${row.column_name} ${row.is_nullable}`);
      const declared = Object.values(schema).flatMap((table) => {
        const { name, columns } = getTableConfig(table);
        return columns.map((column) => `${name}.${column.name} ${column.notNull ? 'NO' : 'YES'}`);
      });
      expect(applied.toSorted()).toEqual(declared.toSorted());
    });
  });
}
