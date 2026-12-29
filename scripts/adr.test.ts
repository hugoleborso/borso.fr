import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const GATES = ['adr-numbers-resolve', 'adr-criteria'] as const;
const COPIED = ['adr.sh', 'typescript-resolve.mjs', 'gates'] as const;
const RECORD_NAME = /^\d{4}-\d{2}-\d{2}T\d{4}-wide-events\.md$/;

const repositories: string[] = [];

function makeRepository(): string {
  const directory = mkdtempSync(join(tmpdir(), 'adr-new-'));
  repositories.push(directory);
  mkdirSync(join(directory, 'scripts'));
  mkdirSync(join(directory, 'docs/adr'), { recursive: true });
  for (const script of COPIED) {
    cpSync(resolve(import.meta.dirname, script), join(directory, 'scripts', script), {
      recursive: true,
    });
  }
  spawnSync('git', ['init', '-q'], { cwd: directory });
  copyFileSync(
    resolve(import.meta.dirname, '../docs/adr/template.md'),
    join(directory, 'docs/adr/template.md'),
  );
  return directory;
}

interface Run {
  readonly status: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

function runAdr(directory: string, argumentsList: readonly string[]): Run {
  const { status, stdout, stderr } = spawnSync(join(directory, 'scripts/adr.sh'), argumentsList, {
    encoding: 'utf8',
  });
  return { status, stdout, stderr };
}

function listRecords(directory: string): string[] {
  return readdirSync(join(directory, 'docs/adr')).filter((name) => name !== 'template.md');
}

afterEach(() => {
  for (const directory of repositories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe('adr.sh new', () => {
  it('writes a record named after the UTC minute and prints its path first', () => {
    const directory = makeRepository();

    const run = runAdr(directory, ['new', 'wide-events']);

    const [record] = listRecords(directory);
    expect(run.status).toBe(0);
    expect(record).toMatch(RECORD_NAME);
    expect(run.stdout.split('\n')[0]).toBe(`docs/adr/${String(record)}`);
  });

  it('stamps the heading and the date from the same minute as the filename', () => {
    const directory = makeRepository();
    runAdr(directory, ['new', 'wide-events']);

    const [record] = listRecords(directory);
    const id = String(record).slice(0, '2026-11-11T1318'.length);
    const body = readFileSync(join(directory, 'docs/adr', String(record)), 'utf8');

    expect(body.startsWith(`# ADR-${id}: `)).toBe(true);
    expect(body).toContain(`- **Date:** ${id.slice(0, '2026-11-11'.length)}\n`);
    expect(body).not.toContain('{{id}}');
    expect(body).not.toContain('{{date}}');
  });

  it('writes a record the gates refuse only for what is left unfilled', () => {
    const directory = makeRepository();
    runAdr(directory, ['new', 'wide-events']);
    const record = join(directory, 'docs/adr', String(listRecords(directory)[0]));
    const runGates = () =>
      spawnSync(
        process.execPath,
        ['--import', './scripts/typescript-resolve.mjs', 'scripts/gates/run.ts', ...GATES],
        { cwd: directory, encoding: 'utf8' },
      );
    const unfilled = runGates();

    expect(unfilled.stdout).toContain('[adr-numbers-resolve] 1 read, 1 hold\n');
    expect(unfilled.stderr.split('\n')[0]).toMatch(/left unfilled$/u);
    expect(unfilled.stderr).not.toMatch(/Criteria section before|Raised/u);

    const filled = readFileSync(record, 'utf8')
      .replace(/<!--[^]*?-->/gu, '')
      .replace(/\{\{[^]*?\}\}/gu, 'filled');
    writeFileSync(record, filled);

    expect(runGates().status).toBe(0);
  });

  it('names each gate it prints a demand of', () => {
    const directory = makeRepository();

    const run = runAdr(directory, ['new', 'wide-events']);

    for (const gate of GATES) expect(run.stdout).toContain(`scripts/gates/${gate}.gate.ts`);
  });

  it('refuses a slug another record already carries, and names that record', () => {
    const directory = makeRepository();
    runAdr(directory, ['new', 'wide-events']);
    const [first] = listRecords(directory);

    const run = runAdr(directory, ['new', 'wide-events']);

    expect(run.status).toBe(1);
    expect(run.stderr).toContain(`docs/adr/${String(first)}`);
    expect(listRecords(directory)).toHaveLength(1);
  });

  it.each([['Wide_Events'], ['wide--events'], ['-wide'], ['wide events']])(
    'refuses %s, which is not kebab-case',
    (slug) => {
      const directory = makeRepository();

      const run = runAdr(directory, ['new', slug]);

      expect(run.status).toBe(2);
      expect(listRecords(directory)).toHaveLength(0);
    },
  );

  it.each([[[]], [['new']], [['list', 'wide-events']], [['new', 'a', 'b']]])(
    'prints its usage for the arguments %j',
    (argumentsList) => {
      const directory = makeRepository();

      const run = runAdr(directory, argumentsList);

      expect(run.status).toBe(2);
      expect(run.stderr).toContain('usage: scripts/adr.sh new <slug>');
    },
  );
});
