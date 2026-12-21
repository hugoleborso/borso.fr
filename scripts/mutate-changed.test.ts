import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const MUTATE_CHANGED_SCRIPT = resolve(import.meta.dirname, 'mutate-changed.sh');

const FAKE_PNPM = `#!/usr/bin/env bash
echo "$*" >> "$PNPM_CALLS"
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
  const mutateChanged = (exitOfEachStrykerCall = 0) => {
    writeFileSync(join(directory, '.pnpm-calls'), '');
    const result = spawnSync(MUTATE_CHANGED_SCRIPT, ['main'], {
      cwd: directory,
      env: { ...environment, FAKE_PNPM_EXIT: String(exitOfEachStrykerCall) },
      encoding: 'utf8',
    });
    const calls = readFileSync(join(directory, '.pnpm-calls'), 'utf8').split('\n').filter(Boolean);
    return { status: result.status, stderr: result.stderr, calls };
  };

  mkdirSync(join(directory, '.fake-bin'));
  writeFileSync(join(directory, '.fake-bin', 'pnpm'), FAKE_PNPM);
  chmodSync(join(directory, '.fake-bin', 'pnpm'), 0o755);
  writeFileSync(join(directory, '.gitignore'), '.fake-bin/\n.pnpm-calls\n');
  writeFiles(WORKSPACE_FILES);
  runGit('init', '-q', '-b', 'main');
  runGit('add', '-A');
  runGit('commit', '-q', '-m', 'base');
  runGit('checkout', '-q', '-b', 'feature');
  return { writeFiles, mutateChanged };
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
