import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { listRefusalsOf } from './in-memory-repository.adapter.ts';
import { gate } from './migration-sql-dsql-compat.gate.ts';

const CORPUS = resolve(import.meta.dirname, '../dsql-migration-corpus');
const MIGRATION = 'apps/demo/api/src/database/migrations/0099_stub.sql';
const VERDICT_HEADER = /^-- dsql-compat: (accepted|refused)$/m;

function listProblems(sql: string): string[] {
  return listRefusalsOf(gate, { tree: { [MIGRATION]: sql } });
}

function readExpectedVerdict(name: string): string {
  return VERDICT_HEADER.exec(readFileSync(join(CORPUS, name), 'utf8'))?.[1] ?? 'missing';
}

const corpusFiles = readdirSync(CORPUS).filter((name) => name.endsWith('.sql'));

describe('migration-sql-dsql-compat', () => {
  it.each(corpusFiles)('gives %s the verdict its header declares', (name) => {
    const expected = readExpectedVerdict(name);
    const problems = listProblems(readFileSync(join(CORPUS, name), 'utf8'));

    expect(problems.length === 0 ? 'accepted' : 'refused').toBe(expected);
  });

  it.each([
    ['jsonb', 'CREATE TABLE "t" ("id" text PRIMARY KEY, "d" JSONB);', 'jsonb is not supported'],
    ['DROP COLUMN', 'ALTER TABLE "t" DROP COLUMN "c";', 'DROP COLUMN is rejected'],
    [
      'DROP NOT NULL',
      'ALTER TABLE "t" ALTER COLUMN "c" DROP NOT NULL;',
      'DROP NOT NULL is rejected',
    ],
    ['SET DEFAULT', 'ALTER TABLE "t" ALTER COLUMN "c" SET DEFAULT 1;', 'SET/DROP DEFAULT'],
    ['DROP DEFAULT', 'ALTER TABLE "t" ALTER COLUMN "c" DROP DEFAULT;', 'SET/DROP DEFAULT'],
    [
      'a partial unique index',
      'CREATE UNIQUE INDEX "i" ON "t" ("c") WHERE "c" IS NOT NULL;',
      'partial index',
    ],
    [
      'an inline REFERENCES',
      'CREATE TABLE "s" ("id" text PRIMARY KEY, "u" text REFERENCES "u"("id"));',
      'REFERENCES declares a foreign key',
    ],
    [
      'two DDL statements before one breakpoint',
      'CREATE TABLE "a" ("id" text);\nCREATE INDEX "i" ON "a" ("id");\n--> statement-breakpoint\n',
      'two DDL statements',
    ],
    [
      'two DDL statements after the last breakpoint',
      'CREATE TABLE "a" ("id" text);--> statement-breakpoint\nDROP TABLE "b"; ALTER TABLE "a" ADD COLUMN "c" text;\n',
      'two DDL statements',
    ],
  ])('refuses %s and names it', (_form, body, message) => {
    const problems = listProblems(body);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(message);
  });

  it.each([
    [
      'one DDL statement per breakpoint, drizzle-kit style',
      'CREATE TABLE "a" ("id" text);--> statement-breakpoint\nCREATE INDEX "i" ON "a" ("id");--> statement-breakpoint\nALTER TABLE "a" ADD COLUMN "c" text;\n',
    ],
    [
      'a DDL statement followed by data statements in its chunk',
      `CREATE TABLE "a" ("id" text);\n--> statement-breakpoint\nINSERT INTO "a" VALUES ('x;y'); UPDATE "a" SET "id" = 'z';\n`,
    ],
    [
      'a semicolon and a DDL word inside a string literal',
      `INSERT INTO "a" VALUES ('; CREATE TABLE b (id text)'); CREATE TABLE "c" ("id" text);\n`,
    ],
    ['a trap written in a comment', '-- never DROP COLUMN or use jsonb here\nSELECT 1;\n'],
    ['a column named references', 'CREATE TABLE "t" ("id" text PRIMARY KEY, "references" text);'],
    ['a column whose name contains jsonb', 'CREATE TABLE "t" ("id" text, "jsonb_text" text);'],
    ['a whole index', 'CREATE INDEX ASYNC "i" ON "t" ("c");'],
  ])('accepts %s', (_form, body) => {
    expect(listProblems(body)).toStrictEqual([]);
  });
});
