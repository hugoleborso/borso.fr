import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = resolve(import.meta.dirname, 'pre-push-passed.sh');
const GATES = ['knip', 'tests-archipel'];
const repositories: string[] = [];

function createRepository() {
  const directory = mkdtempSync(join(tmpdir(), 'pre-push-passed-'));
  repositories.push(directory);
  const options = {
    cwd: directory,
    env: {
      ...process.env,
      GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_AUTHOR_NAME: 'passed',
      GIT_AUTHOR_EMAIL: 'passed@localhost',
      GIT_COMMITTER_NAME: 'passed',
      GIT_COMMITTER_EMAIL: 'passed@localhost',
    },
    encoding: 'utf8',
  } as const;
  const runGit = (...args: string[]): string => execFileSync('git', args, options).trim();
  const commit = (path: string): string => {
    writeFileSync(join(directory, path), 'content\n');
    runGit('add', '-A');
    runGit('commit', '-q', '-m', path);
    return runGit('rev-parse', 'HEAD');
  };
  const record = (base: string, head: string): void => {
    execFileSync(SCRIPT, ['--record', base, head, ...GATES], options);
  };
  const ask = (base: string): { status: number | null; stdout: string } => {
    const { status, stdout } = spawnSync(SCRIPT, [base], options);
    return { status, stdout };
  };
  runGit('init', '-q', '-b', 'main');
  mkdirSync(join(directory, 'docs'));
  return { directory, commit, record, ask };
}

const NOTHING_PASSED = { status: 1, stdout: '' };
const PASSED = { status: 0, stdout: 'knip tests-archipel\n' };

afterEach(() => {
  for (const directory of repositories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe('pre-push-passed.sh', () => {
  it('prints the gates of a push over the same commit and range', () => {
    const { commit, record, ask } = createRepository();
    const base = commit('a.ts');
    const head = commit('b.ts');
    expect(ask(base)).toEqual(NOTHING_PASSED);
    record(base, head);

    expect(ask(base)).toEqual(PASSED);
  });

  it('ignores documents, in the range and in the working tree', () => {
    const { directory, commit, record, ask } = createRepository();
    const base = commit('a.ts');
    const specified = commit('docs/spec.md');
    const head = commit('b.ts');
    writeFileSync(join(directory, 'docs/friction.md'), '');
    record(specified, head);

    expect(ask(base)).toEqual(PASSED);
  });

  it('prints nothing for a narrower range, a later commit or an unknown base', () => {
    const { commit, record, ask } = createRepository();
    const base = commit('a.ts');
    const middle = commit('b.ts');
    record(middle, commit('c.ts'));

    expect(ask(base)).toEqual(NOTHING_PASSED);
    expect(ask('0123456789012345678901234567890123456789')).toEqual(NOTHING_PASSED);
    commit('d.ts');
    expect(ask(middle)).toEqual(NOTHING_PASSED);
  });

  it('records nothing when the tree or the commit is not what was pushed', () => {
    const { directory, commit, record, ask } = createRepository();
    const base = commit('a.ts');
    const head = commit('b.ts');
    writeFileSync(join(directory, 'untracked.ts'), '');
    record(base, head);
    expect(ask(base)).toEqual(NOTHING_PASSED);

    rmSync(join(directory, 'untracked.ts'));
    record(base, base);
    expect(ask(base)).toEqual(NOTHING_PASSED);
  });
});
