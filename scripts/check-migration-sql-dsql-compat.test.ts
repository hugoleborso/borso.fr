import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const GATE = resolve(import.meta.dirname, 'check-migration-sql-dsql-compat.sh');
const CORPUS = resolve(import.meta.dirname, 'dsql-migration-corpus');
const VERDICT_HEADER = /^-- dsql-compat: (accepted|refused)$/m;
const REFUSED_MIGRATION = `ALTER TABLE "song" DROP COLUMN "kind";\n`;
const ACCEPTED_MIGRATION = `ALTER TABLE "song" ADD COLUMN "kind" text;\n`;
const STUB_NAME = '0099_stub.sql';

const scratchFolders: string[] = [];

function writeStub(body: string): string {
  const directory = mkdtempSync(join(tmpdir(), 'migration-gate-'));
  scratchFolders.push(directory);
  writeFileSync(join(directory, STUB_NAME), body);
  return directory;
}

interface GateRun {
  readonly status: number;
  readonly output: string;
}

function runGate(directory: string, ...paths: string[]): GateRun {
  try {
    execFileSync(GATE, paths, { cwd: directory, stdio: 'pipe' });
    return { status: 0, output: '' };
  } catch (error) {
    if (
      error instanceof Error &&
      'status' in error &&
      typeof error.status === 'number' &&
      'stderr' in error &&
      Buffer.isBuffer(error.stderr)
    ) {
      return { status: error.status, output: error.stderr.toString('utf8') };
    }
    throw error;
  }
}

function runOnStub(body: string): GateRun {
  return runGate(writeStub(body), STUB_NAME);
}

function readExpectedVerdict(name: string): string {
  return VERDICT_HEADER.exec(readFileSync(join(CORPUS, name), 'utf8'))?.[1] ?? 'missing';
}

const corpusFiles = readdirSync(CORPUS).filter((name) => name.endsWith('.sql'));

afterEach(() => {
  for (const directory of scratchFolders.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe('check-migration-sql-dsql-compat.sh', () => {
  it('reads a stub migration outside the migrations folder, by a path relative to the caller', () => {
    expect(runOnStub(REFUSED_MIGRATION).status).toBe(1);
  });

  it('reads a stub migration given by its absolute path', () => {
    const directory = writeStub(REFUSED_MIGRATION);

    expect(runGate(tmpdir(), join(directory, STUB_NAME)).status).toBe(1);
  });

  it('skips a path that is gone, as a staged deletion is', () => {
    expect(runGate(tmpdir(), 'deleted-migration.sql').status).toBe(0);
  });

  it('accepts a plain ADD COLUMN', () => {
    expect(runOnStub(ACCEPTED_MIGRATION).status).toBe(0);
  });

  it('passes every migration in the repository', () => {
    expect(runGate(tmpdir()).status).toBe(0);
  });

  it.each(corpusFiles)('gives %s the verdict its header declares', (name) => {
    const expected = readExpectedVerdict(name);
    const { status } = runGate(CORPUS, name);

    expect(status === 0 ? 'accepted' : 'refused').toBe(expected);
  });

  it.each([
    ['jsonb', 'CREATE TABLE "t" ("id" text PRIMARY KEY, "d" JSONB);', 'jsonb is not supported'],
    ['DROP COLUMN', 'ALTER TABLE "t" DROP COLUMN "c";', 'DROP COLUMN is rejected'],
    ['DROP NOT NULL', 'ALTER TABLE "t" ALTER COLUMN "c" DROP NOT NULL;', 'SET/DROP NOT NULL'],
    ['SET NOT NULL', 'ALTER TABLE "t" ALTER COLUMN "c" SET NOT NULL;', 'SET/DROP NOT NULL'],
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
    const { status, output } = runOnStub(body);

    expect(status).toBe(1);
    expect(output).toContain(message);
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
    expect(runOnStub(body).status).toBe(0);
  });
});
