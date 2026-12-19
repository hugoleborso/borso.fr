import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const GATE = resolve(import.meta.dirname, 'check-migration-sql-dsql-lint.ts');
const TYPESCRIPT_LOADER = resolve(import.meta.dirname, 'typescript-resolve.mjs');
const CORPUS = resolve(import.meta.dirname, 'dsql-migration-corpus');
const RULES_HEADER = /^-- dsql-lint: (.+)$/m;
const CLEAN = 'clean';
const MUTED_RULES = new Set(['index_async', 'index_using']);
const STUB_NAME = '0099_stub.sql';
const GATE_TIMEOUT_MILLISECONDS = 30_000;

const scratchFolders: string[] = [];

interface GateRun {
  readonly status: number | null;
  readonly output: string;
}

function runGate(directory: string, ...paths: string[]): GateRun {
  const run = spawnSync(process.execPath, ['--import', TYPESCRIPT_LOADER, GATE, ...paths], {
    cwd: directory,
    encoding: 'utf8',
  });
  return { status: run.status, output: `${run.stdout}${run.stderr}` };
}

function writeStub(body: string): string {
  const directory = mkdtempSync(join(tmpdir(), 'dsql-lint-gate-'));
  scratchFolders.push(directory);
  writeFileSync(join(directory, STUB_NAME), body);
  return directory;
}

function readDeclaredRules(name: string): readonly string[] {
  const declared = RULES_HEADER.exec(readFileSync(join(CORPUS, name), 'utf8'))?.[1];
  if (declared === undefined) throw new Error(`${name} declares no "-- dsql-lint:" header`);
  return declared === CLEAN ? [] : declared.split(',').map((rule) => rule.trim());
}

const corpusFiles = readdirSync(CORPUS).filter((name) => name.endsWith('.sql'));

afterEach(() => {
  for (const directory of scratchFolders.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe('check-migration-sql-dsql-lint.ts', () => {
  it.each(corpusFiles)(
    'gives %s the verdict its declared rules imply',
    (name) => {
      const declared = readDeclaredRules(name);
      const refused = declared.filter((rule) => !MUTED_RULES.has(rule));
      const muted = declared.filter((rule) => MUTED_RULES.has(rule));
      const { status, output } = runGate(CORPUS, name);

      expect(status).toBe(refused.length > 0 ? 1 : 0);
      for (const rule of refused) expect(output).toContain(`: ${rule}: `);
      for (const rule of muted) expect(output).toContain(`${rule} 1`);
    },
    GATE_TIMEOUT_MILLISECONDS,
  );

  it(
    'passes every migration in the repository, from any directory',
    () => {
      const { status, output } = runGate(tmpdir());

      expect(output).toContain('migration(s) pass');
      expect(status).toBe(0);
    },
    GATE_TIMEOUT_MILLISECONDS,
  );

  it(
    'reads a stub given by its absolute path',
    () => {
      const directory = writeStub('CREATE TABLE "t" ("id" serial PRIMARY KEY);\n');

      expect(runGate(tmpdir(), join(directory, STUB_NAME)).status).toBe(1);
    },
    GATE_TIMEOUT_MILLISECONDS,
  );

  it(
    'refuses a statement the linter cannot parse',
    () => {
      const { status, output } = runGate(writeStub('CREATE TABLEE oops (;\n'), STUB_NAME);

      expect(status).toBe(1);
      expect(output).toContain('parse_error');
    },
    GATE_TIMEOUT_MILLISECONDS,
  );

  it(
    'passes when every path given is gone, as a staged deletion is',
    () => {
      const { status, output } = runGate(tmpdir(), 'deleted-migration.sql');

      expect(status).toBe(0);
      expect(output).toContain('no migration to lint');
    },
    GATE_TIMEOUT_MILLISECONDS,
  );

  it(
    'says none is muted when no finding is',
    () => {
      const { status, output } = runGate(writeStub('CREATE TABLE "t" ("id" text);\n'), STUB_NAME);

      expect(status).toBe(0);
      expect(output).toContain('rewrites them: none');
    },
    GATE_TIMEOUT_MILLISECONDS,
  );
});
