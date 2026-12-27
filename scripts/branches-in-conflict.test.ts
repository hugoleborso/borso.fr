import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = resolve(import.meta.dirname, 'branches-in-conflict.sh');
const THREE_DAYS_AGO = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
const directories: string[] = [];

function createRepository() {
  const directory = mkdtempSync(join(tmpdir(), 'branches-in-conflict-'));
  directories.push(directory);
  const tools = join(directory, 'tools');
  mkdirSync(tools);
  const mergedTips = join(directory, 'merged-tips');
  writeFileSync(mergedTips, '');
  writeFileSync(join(tools, 'gh'), `#!/bin/sh\ncat '${mergedTips}'\n`);
  chmodSync(join(tools, 'gh'), 0o755);
  const environment = {
    ...process.env,
    PATH: `${tools}:${process.env.PATH ?? ''}`,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'one',
    GIT_AUTHOR_EMAIL: 'one@localhost',
    GIT_COMMITTER_NAME: 'one',
    GIT_COMMITTER_EMAIL: 'one@localhost',
  };
  const work = join(directory, 'work');
  mkdirSync(join(work, 'apps'), { recursive: true });
  const runGit = (args: readonly string[], extra: NodeJS.ProcessEnv = {}): string =>
    execFileSync('git', args, {
      cwd: work,
      env: { ...environment, ...extra },
      encoding: 'utf8',
    }).trim();
  const commit = (file: string, content: string, committedAt?: string): string => {
    writeFileSync(join(work, file), content);
    runGit(['add', '-A']);
    runGit(
      ['commit', '-q', '-m', 'change'],
      committedAt === undefined ? {} : { GIT_COMMITTER_DATE: committedAt },
    );
    return runGit(['rev-parse', 'HEAD']);
  };
  const pushSibling = (file: string, committedAt?: string): string => {
    runGit(['checkout', '-q', '-b', 'sibling', 'main']);
    const tip = commit(file, 'theirs\n', committedAt);
    runGit(['update-ref', 'refs/remotes/origin/claude/sibling', tip]);
    runGit(['checkout', '-q', 'claude/mine']);
    return tip;
  };
  const printConflicts = (): string =>
    execFileSync(SCRIPT, { cwd: work, env: environment, encoding: 'utf8' }).trim();

  runGit(['init', '-q', '-b', 'main']);
  commit('apps/merge.ts', 'base\n');
  commit('notes.md', 'base\n');
  runGit(['update-ref', 'refs/remotes/origin/main', 'main']);
  runGit(['checkout', '-q', '-b', 'claude/mine']);
  commit('notes.md', 'ours\n');
  commit('apps/merge.ts', 'ours\n');
  const pushThenAmend = (): void => {
    runGit(['update-ref', 'refs/remotes/origin/claude/mine', 'HEAD']);
    writeFileSync(join(work, 'apps/merge.ts'), 'ours, again\n');
    runGit(['commit', '-q', '-a', '--amend', '--no-edit']);
  };
  return { pushSibling, pushThenAmend, printConflicts, mergedTips };
}

afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true });
});

describe('branches-in-conflict.sh', () => {
  it('names the branch of another session that rewrote the same code', () => {
    const { pushSibling, printConflicts } = createRepository();
    pushSibling('apps/merge.ts');
    expect(printConflicts()).toBe(
      '[same-files] origin/claude/sibling, not merged, conflicts with this branch in: apps/merge.ts',
    );
  });

  it.each([
    ['changed another file', 'apps/other.ts', undefined],
    ['changed the same document', 'notes.md', undefined],
    ['has not moved for two days', 'apps/merge.ts', THREE_DAYS_AGO],
  ])('leaves out a branch that %s', (_reason, file, committedAt) => {
    const { pushSibling, printConflicts } = createRepository();
    pushSibling(file, committedAt);
    expect(printConflicts()).toBe('');
  });

  it('leaves out the branch itself, as GitHub held it before an amend', () => {
    const { pushThenAmend, printConflicts } = createRepository();
    pushThenAmend();
    expect(printConflicts()).toBe('');
  });

  it('leaves out a branch GitHub merged by squash', () => {
    const { pushSibling, printConflicts, mergedTips } = createRepository();
    writeFileSync(mergedTips, `${pushSibling('apps/merge.ts')}\n`);
    expect(printConflicts()).toBe('');
  });
});
