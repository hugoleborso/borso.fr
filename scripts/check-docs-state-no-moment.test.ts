import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const GATE = 'check-docs-state-no-moment.sh';
const RUNBOOK = 'docs/knowledge/a-runbook.md';
const LINE_ALREADY_THERE = 'The script has not run once.\n';

const repositories: string[] = [];

function git(directory: string, ...args: string[]): void {
  execFileSync('git', args, { cwd: directory, stdio: 'pipe' });
}

function write(directory: string, path: string, body: string): void {
  mkdirSync(join(directory, dirname(path)), { recursive: true });
  writeFileSync(join(directory, path), body);
}

function makeRepository(): string {
  const directory = mkdtempSync(join(tmpdir(), 'docs-state-no-moment-'));
  repositories.push(directory);
  mkdirSync(join(directory, 'scripts'));
  copyFileSync(resolve(import.meta.dirname, GATE), join(directory, 'scripts', GATE));
  git(directory, 'init', '-q', '-b', 'main');
  git(directory, 'config', 'user.email', 'gate@example.invalid');
  git(directory, 'config', 'user.name', 'gate');
  write(directory, RUNBOOK, LINE_ALREADY_THERE);
  git(directory, 'add', '.');
  git(directory, 'commit', '-qm', 'start');
  return directory;
}

function runGate(directory: string, ...args: string[]): string {
  try {
    execFileSync(join(directory, 'scripts', GATE), args, { cwd: directory, stdio: 'pipe' });
    return '';
  } catch (error) {
    if (error instanceof Error && 'stderr' in error) return String(error.stderr);
    throw error;
  }
}

function judgeStaged(path: string, line: string): string {
  const directory = makeRepository();
  write(directory, path, `${path === RUNBOOK ? LINE_ALREADY_THERE : ''}${line}\n`);
  git(directory, 'add', '.');
  return runGate(directory);
}

afterEach(() => {
  for (const directory of repositories.splice(0)) rmSync(directory, { recursive: true });
});

describe('check-docs-state-no-moment', () => {
  it.each([
    [RUNBOOK, 'No run had executed it on that date.'],
    ['docs/adr/2099-01-01T0000-a.md', 'Not tried: Safari on an iPhone.'],
    ['docs/features/pragma/a/spec/spec.md', 'Pressing one says it needs the network, as today.'],
    ['CLAUDE.md', 'Its API may still change.'],
    ['docs/architecture/a.md', 'The route is not used yet.'],
    ['docs/adr/2099-01-01T0000-a.md', 'The form answers as it does today.'],
  ])('refuses a moment added to %s', (path, line) => {
    expect(judgeStaged(path, line)).toContain(`${path}: ${line}`);
  });

  it.each([
    [RUNBOOK, 'The script runs its agents one at a time.'],
    [RUNBOOK, 'When no session has a setlist, the list is hidden.'],
    [RUNBOOK, 'The page asks a name of whoever opens it for the first time.'],
    [RUNBOOK, 'It printed "not tried" and `for now`.'],
    ['docs/dantotsus/a-story.md', 'No run had executed it.'],
    ['docs/features/pragma/a/validation/report.md', 'Not tried on Safari.'],
  ])('accepts, in %s, %s', (path, line) => {
    expect(judgeStaged(path, line)).toBe('');
  });

  it('reads what a branch adds over the base it is given', () => {
    const directory = makeRepository();
    git(directory, 'checkout', '-qb', 'work');
    write(directory, 'docs/standards/a.md', 'The gate is off for now.\n');
    git(directory, 'add', '.');
    git(directory, 'commit', '-qm', 'work');
    expect(runGate(directory, 'main')).toContain('docs/standards/a.md');
    expect(runGate(directory)).toBe('');
  });
});
