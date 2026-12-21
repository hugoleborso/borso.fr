import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const MUTATE_CHANGED_SCRIPT = resolve(import.meta.dirname, 'mutate-changed.sh');

const FAKE_PNPM = `#!/usr/bin/env bash
echo "$*" >> "$PNPM_CALLS"
case "$*" in
  *"\${FAKE_PNPM_SLOW_FILE:-no file}"*) sleep "\${FAKE_PNPM_SLOW_SECONDS:-0}" ;;
  *) sleep "\${FAKE_PNPM_SECONDS:-0}" ;;
esac
exit "\${FAKE_PNPM_EXIT:-0}"
`;

const WORKSPACE_FILES = {
  'pnpm-lock.yaml': 'lockfileVersion: 9\n',
  'stryker.shared.js': 'export {};\n',
  'stryker-zero-test-guard.js': 'export {};\n',
  'stryker.config.js': 'export default {};\n',
  'vitest.config.ts': 'export default {};\n',
  'apps/web/stryker.config.js': 'export default {};\n',
  'apps/web/vitest.config.ts': 'export default {};\n',
  'apps/web/site/src/menu.core.ts': 'export const menu = 1;\n',
  'apps/web/site/src/copy.hook.ts': 'export const useCopy = () => 1;\n',
  'apps/game/stryker.config.js': 'export default {};\n',
  'apps/game/vitest.mutation.config.ts': 'export default {};\n',
  'infra/shared/vitest.config.ts': 'export default {};\n',
};

const directories: string[] = [];

function isolatedEnvironment(directory: string): NodeJS.ProcessEnv {
  return {
    ...process.env,
    PATH: `${join(directory, '.fake-bin')}:${process.env.PATH ?? ''}`,
    PNPM_CALLS: join(directory, '.pnpm-calls'),
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'mutate',
    GIT_AUTHOR_EMAIL: 'mutate@localhost',
    GIT_COMMITTER_NAME: 'mutate',
    GIT_COMMITTER_EMAIL: 'mutate@localhost',
  };
}

function createRepository() {
  const directory = mkdtempSync(join(tmpdir(), 'mutate-changed-'));
  directories.push(directory);
  const environment = isolatedEnvironment(directory);
  const runGit = (...args: string[]): void => {
    execFileSync('git', args, { cwd: directory, env: environment });
  };
  const writeFiles = (files: Record<string, string>): void => {
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(directory, path)), { recursive: true });
      writeFileSync(join(directory, path), content);
    }
  };
  const mutateChanged = (exitOfEachStrykerCall = 0, extraEnvironment: NodeJS.ProcessEnv = {}) => {
    writeFileSync(join(directory, '.pnpm-calls'), '');
    const result = spawnSync(MUTATE_CHANGED_SCRIPT, ['main'], {
      cwd: directory,
      env: { ...environment, FAKE_PNPM_EXIT: String(exitOfEachStrykerCall), ...extraEnvironment },
      encoding: 'utf8',
    });
    const calls = readFileSync(join(directory, '.pnpm-calls'), 'utf8').split('\n').filter(Boolean);
    return { status: result.status, stdout: result.stdout, stderr: result.stderr, calls };
  };
  const reportsOf = (workspace: string): string[] =>
    readdirSync(join(directory, workspace, 'reports/mutation')).toSorted();

  mkdirSync(join(directory, '.fake-bin'));
  writeFileSync(join(directory, '.fake-bin', 'pnpm'), FAKE_PNPM);
  chmodSync(join(directory, '.fake-bin', 'pnpm'), 0o755);
  writeFileSync(join(directory, '.gitignore'), '.fake-bin/\n.pnpm-calls\nreports\n');
  writeFiles(WORKSPACE_FILES);
  runGit('init', '-q', '-b', 'main');
  runGit('add', '-A');
  runGit('commit', '-q', '-m', 'base');
  runGit('checkout', '-q', '-b', 'feature');
  return { writeFiles, mutateChanged, reportsOf };
}

afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe('mutate-changed.sh on a change to the mutation setup alone', () => {
  it('dry-runs the one workspace whose Vitest config changed', () => {
    const repository = createRepository();
    repository.writeFiles({ 'apps/web/vitest.config.ts': 'export default { changed: 1 };\n' });

    const { status, calls } = repository.mutateChanged();

    expect(status).toBe(0);
    expect(calls).toEqual(['--dir apps/web exec stryker run --dryRunOnly']);
  });

  it.each(['stryker.shared.js', 'stryker-zero-test-guard.js'])(
    "runs every workspace's whole suite when the shared file %s changes",
    (sharedFile) => {
      const repository = createRepository();
      repository.writeFiles({ [sharedFile]: 'export const changed = 1;\n' });

      const { calls } = repository.mutateChanged();

      expect(calls).toEqual([
        '--dir . exec stryker run --dryRunOnly',
        '--dir apps/game exec stryker run --dryRunOnly',
        '--dir apps/web exec stryker run --dryRunOnly',
      ]);
    },
  );

  it('dry-runs a workspace whose setup changed, even after its changed files ran', () => {
    const repository = createRepository();
    repository.writeFiles({
      'apps/web/vitest.config.ts': 'export default { changed: 1 };\n',
      'apps/web/site/src/menu.core.ts': 'export const menu = 2;\n',
      'apps/game/vitest.mutation.config.ts': 'export default { changed: 1 };\n',
    });

    const { calls } = repository.mutateChanged();

    expect(calls).toHaveLength(3);
    expect(calls[0]).toMatch(
      /^--filter @borso-app\/web exec stryker run .*--mutate site\/src\/menu\.core\.ts$/,
    );
    expect(calls.slice(1)).toEqual([
      '--dir apps/game exec stryker run --dryRunOnly',
      '--dir apps/web exec stryker run --dryRunOnly',
    ]);
  });

  it('mutates only the files a widened mutate glob adds', () => {
    const repository = createRepository();
    repository.writeFiles({
      'apps/web/stryker.config.js': "export default { mutate: ['site/src/**/*.hook.ts'] };\n",
    });

    const { calls } = repository.mutateChanged();

    expect(calls).toEqual(['--dir apps/web exec stryker run --mutate site/src/copy.hook.ts']);
  });

  it('mutates a new workspace once, through its changed files and their incremental file', () => {
    const repository = createRepository();
    repository.writeFiles({
      'apps/fresh/stryker.config.js': "export default { mutate: ['domain/**/*.core.ts'] };\n",
      'apps/fresh/vitest.mutation.config.ts': 'export default {};\n',
      'apps/fresh/domain/rule.core.ts': 'export const rule = 1;\n',
    });

    const { status, calls } = repository.mutateChanged();

    expect(status).toBe(0);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatch(
      /^--filter @borso-app\/fresh exec stryker run --incremental .*--mutate domain\/rule\.core\.ts$/,
    );
  });

  it('runs nothing for a Vitest config in a folder Stryker never starts in', () => {
    const repository = createRepository();
    repository.writeFiles({ 'infra/shared/vitest.config.ts': 'export default { changed: 1 };\n' });

    const { status, calls } = repository.mutateChanged();

    expect(status).toBe(0);
    expect(calls).toEqual([]);
  });

  it('fails, naming the workspace, when its dry run fails', () => {
    const repository = createRepository();
    repository.writeFiles({ 'apps/game/stryker.config.js': 'export default { changed: 1 };\n' });

    const { status, stderr } = repository.mutateChanged(1);

    expect(status).toBe(1);
    expect(stderr).toContain('apps/game: dry run, its mutation setup changed');
  });
});

describe('mutate-changed.sh on an app hook', () => {
  it.each([
    ['the hook', 'apps/web/site/src/copy.hook.ts'],
    ['its test alone', 'apps/web/site/src/copy.hook.test.tsx'],
  ])('mutates a hook when %s changed', (_change, changedPath) => {
    const repository = createRepository();
    repository.writeFiles({ [changedPath]: 'export const changed = 2;\n' });

    const { calls } = repository.mutateChanged();

    expect(calls.at(-1)).toMatch(/--mutate site\/src\/copy\.hook\.ts$/u);
  });
});

const FIVE_CHANGED_CORE_FILES = Object.fromEntries(
  ['a', 'b', 'c', 'd', 'e'].map((name) => [
    `apps/web/site/src/${name}.core.ts`,
    `export const ${name} = 1;\n`,
  ]),
);

function mutatedListsOf(calls: string[]): string[] {
  return calls.map((call) => call.replace(/^.* --mutate /u, ''));
}

describe('mutate-changed.sh in batches', () => {
  it('grades the sorted changed files in fixed slices, each with its own incremental file', () => {
    const repository = createRepository();
    repository.writeFiles(FIVE_CHANGED_CORE_FILES);

    const { status, calls } = repository.mutateChanged(0, { MUTATE_CHANGED_BATCH_FILES: '2' });

    expect(status).toBe(0);
    expect(mutatedListsOf(calls)).toEqual([
      'site/src/a.core.ts,site/src/b.core.ts',
      'site/src/c.core.ts,site/src/d.core.ts',
      'site/src/e.core.ts',
    ]);
    const incrementalFiles = calls.map((call) => /--incrementalFile (\S+)/u.exec(call)?.[1]);
    expect(incrementalFiles).toEqual([
      expect.stringMatching(/^reports\/mutation\/incremental-[0-9a-f]{16}-1\.1\.json$/u),
      expect.stringMatching(/-2\.1\.json$/u),
      expect.stringMatching(/-3\.1\.json$/u),
    ]);
  });

  it('cuts a slice whose source outweighs the byte cap, and leaves the other slices whole', () => {
    const repository = createRepository();
    repository.writeFiles({
      ...FIVE_CHANGED_CORE_FILES,
      'apps/web/site/src/a.core.ts': `export const a = '${'x'.repeat(40)}';\n`,
    });

    const { calls } = repository.mutateChanged(0, {
      MUTATE_CHANGED_BATCH_FILES: '2',
      MUTATE_CHANGED_BATCH_BYTES: '50',
    });

    expect(mutatedListsOf(calls)).toEqual([
      'site/src/a.core.ts',
      'site/src/b.core.ts',
      'site/src/c.core.ts,site/src/d.core.ts',
      'site/src/e.core.ts',
    ]);
    expect(calls.map((call) => /-(\d+\.\d+)\.json /u.exec(call)?.[1])).toEqual([
      '1.1',
      '1.2',
      '2.1',
      '3.1',
    ]);
  });

  it('skips every batch that passed on the same inputs', () => {
    const repository = createRepository();
    repository.writeFiles(FIVE_CHANGED_CORE_FILES);
    repository.mutateChanged(0, { MUTATE_CHANGED_BATCH_FILES: '2' });

    const { status, stdout, calls } = repository.mutateChanged(0, {
      MUTATE_CHANGED_BATCH_FILES: '2',
    });

    expect(status).toBe(0);
    expect(calls).toEqual([]);
    expect(stdout).toContain('batch 3 of 3 (3.1) passed on these exact inputs, skipped');
    expect(stdout).toContain('3 graded, 0 run here, 3 skipped as already passed');
  });

  it.each([
    ['a test the batch reads', 'apps/web/site/src/a.core.test.ts'],
    ['a gated file of another batch', 'apps/web/site/src/e.core.ts'],
    ['a fixture the fingerprint covers', 'apps/web/site/src/fixtures.ts'],
  ])('grades every batch again once %s changes', (_change, changedPath) => {
    const repository = createRepository();
    repository.writeFiles(FIVE_CHANGED_CORE_FILES);
    repository.mutateChanged(0, { MUTATE_CHANGED_BATCH_FILES: '2' });
    repository.writeFiles({ [changedPath]: 'export const moved = 3;\n' });

    const { calls } = repository.mutateChanged(0, { MUTATE_CHANGED_BATCH_FILES: '2' });

    expect(calls).toHaveLength(3);
  });

  it('deletes the files of a batch the current cut no longer has', () => {
    const repository = createRepository();
    repository.writeFiles(FIVE_CHANGED_CORE_FILES);
    repository.mutateChanged(0, { MUTATE_CHANGED_BATCH_FILES: '2' });

    repository.mutateChanged(0, { MUTATE_CHANGED_BATCH_FILES: '5' });

    const batchIds = repository
      .reportsOf('apps/web')
      .map((name) => /^incremental-[0-9a-f]{16}-(\d+\.\d+)/u.exec(name)?.[1]);
    expect(new Set(batchIds)).toEqual(new Set(['1.1']));
  });

  it('stops the batch the budget outlives, starts none after it, and says the check is not finished', () => {
    const repository = createRepository();
    repository.writeFiles(FIVE_CHANGED_CORE_FILES);

    const { status, stdout, stderr, calls } = repository.mutateChanged(0, {
      MUTATE_CHANGED_BATCH_FILES: '2',
      MUTATE_CHANGED_BUDGET_SECONDS: '1',
      FAKE_PNPM_SLOW_FILE: 'c.core.ts',
      FAKE_PNPM_SLOW_SECONDS: '4',
    });

    expect(status).toBe(3);
    expect(mutatedListsOf(calls)).toEqual([
      'site/src/a.core.ts,site/src/b.core.ts',
      'site/src/c.core.ts,site/src/d.core.ts',
    ]);
    expect(stdout).toContain('batch 2 of 3 (2.1), 2 file(s): stopped by the time budget');
    expect(stdout).toContain(
      'batch 3 of 3 (3.1), 1 file(s): not started, the time budget is spent',
    );
    expect(stderr).toContain('NOT FINISHED, no mutant has survived so far');
    expect(stderr).toContain('1 run(s) graded and 2 left');
    expect(stderr).toContain('Re-run the check');
    expect(stderr).not.toContain('FAILED');
    expect(stderr).not.toContain('CANNOT FINISH');
    expect(repository.reportsOf('apps/web').filter((name) => name.includes('-passed-'))).toEqual([
      expect.stringMatching(/-1\.1-passed-[0-9a-f]{16}\.json$/u),
    ]);
  });

  it('continues on the next run with the batches the last one left', () => {
    const repository = createRepository();
    repository.writeFiles({
      'apps/web/site/src/a.core.ts': 'export const a = 1;\n',
      'apps/web/site/src/b.core.ts': 'export const b = 1;\n',
    });
    const budgeted = { MUTATE_CHANGED_BATCH_FILES: '1', MUTATE_CHANGED_BUDGET_SECONDS: '1' };
    const first = repository.mutateChanged(0, {
      ...budgeted,
      FAKE_PNPM_SLOW_FILE: 'b.core.ts',
      FAKE_PNPM_SLOW_SECONDS: '4',
    });

    const second = repository.mutateChanged(0, budgeted);

    expect(first.status).toBe(3);
    expect(mutatedListsOf(first.calls)).toEqual(['site/src/a.core.ts', 'site/src/b.core.ts']);
    expect(second.status).toBe(0);
    expect(mutatedListsOf(second.calls)).toEqual(['site/src/b.core.ts']);
  });

  it('says a re-run cannot finish when one batch outlasts the whole budget', () => {
    const repository = createRepository();
    repository.writeFiles({ 'apps/web/site/src/a.core.ts': 'export const a = 1;\n' });

    const { status, stderr } = repository.mutateChanged(0, {
      MUTATE_CHANGED_BUDGET_SECONDS: '1',
      FAKE_PNPM_SECONDS: '4',
    });

    expect(status).toBe(4);
    expect(stderr).toContain('CANNOT FINISH: web: batch 1 of 1 (1.1), 1 file(s) alone outlasted');
    expect(stderr).toContain('Cut the batches smaller');
    expect(stderr).not.toContain('Re-run the check');
    expect(repository.reportsOf('apps/web').filter((name) => name.includes('passed'))).toEqual([]);
  });

  it('fails at once on a surviving mutant, with a message no re-run can satisfy', () => {
    const repository = createRepository();
    repository.writeFiles(FIVE_CHANGED_CORE_FILES);

    const { status, stderr, calls } = repository.mutateChanged(1, {
      MUTATE_CHANGED_BATCH_FILES: '2',
      MUTATE_CHANGED_BUDGET_SECONDS: '60',
    });

    expect(status).toBe(1);
    expect(calls).toHaveLength(1);
    expect(stderr).toContain('FAILED, a mutant survived or the run broke: web: batch 1 of 3 (1.1)');
    expect(stderr).toContain('A re-run will not turn this green');
    expect(stderr).not.toContain('NOT FINISHED');
    expect(repository.reportsOf('apps/web').filter((name) => name.includes('passed'))).toEqual([]);
  });
});
