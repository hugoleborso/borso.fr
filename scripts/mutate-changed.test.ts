import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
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
exit "\${FAKE_PNPM_EXIT:-0}"
`;

const WORKSPACE_FILES = {
  'pnpm-lock.yaml': 'lockfileVersion: 9\n',
  'stryker.shared.js': 'export {};\n',
  'stryker-zero-test-guard.js': 'export {};\n',
  'packages/shared/build/closed-network.config.ts': 'export {};\n',
  'packages/shared/build/closed-network.setup.js': 'export {};\n',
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

function createRepository(filesOnMain: Record<string, string> = {}) {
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
  const readShards = (script = MUTATE_CHANGED_SCRIPT): unknown =>
    JSON.parse(
      execFileSync(script, ['--shards', 'main'], {
        cwd: directory,
        env: environment,
        encoding: 'utf8',
      }),
    );
  const mutateChanged = (exitOfEachStrykerCall = 0, shard = '1/1', scopes: string[] = []) => {
    writeFileSync(join(directory, '.pnpm-calls'), '');
    const result = spawnSync(MUTATE_CHANGED_SCRIPT, ['main', ...scopes], {
      cwd: directory,
      env: {
        ...environment,
        FAKE_PNPM_EXIT: String(exitOfEachStrykerCall),
        MUTATION_SHARD: shard,
      },
      encoding: 'utf8',
    });
    const calls = readFileSync(join(directory, '.pnpm-calls'), 'utf8').split('\n').filter(Boolean);
    return { status: result.status, stderr: result.stderr, calls };
  };

  mkdirSync(join(directory, '.fake-bin'));
  writeFileSync(join(directory, '.fake-bin', 'pnpm'), FAKE_PNPM);
  chmodSync(join(directory, '.fake-bin', 'pnpm'), 0o755);
  writeFileSync(join(directory, '.gitignore'), '.fake-bin/\n.pnpm-calls\nreports/\n');
  writeFiles({ ...WORKSPACE_FILES, ...filesOnMain });
  runGit('init', '-q', '-b', 'main');
  runGit('add', '-A');
  runGit('commit', '-q', '-m', 'base');
  runGit('checkout', '-q', '-b', 'feature');
  const pathOf = (path: string): string => join(directory, path);
  return { writeFiles, readShards, mutateChanged, pathOf };
}

afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe('mutate-changed.sh on a change to the mutation setup alone', () => {
  it.each(['vitest.config.ts', 'vitest.mutation.config.ts', 'vitest.timeout.config.ts'])(
    'dry-runs the one workspace whose %s changed',
    (config) => {
      const repository = createRepository();
      repository.writeFiles({ [`apps/web/${config}`]: 'export default { changed: 1 };\n' });

      const { status, calls } = repository.mutateChanged();

      expect(status).toBe(0);
      expect(calls).toEqual(['--dir apps/web exec stryker run --dryRunOnly']);
    },
  );

  it.each([
    'stryker.shared.js',
    'stryker-zero-test-guard.js',
    'packages/shared/build/closed-network.setup.js',
  ])("runs every workspace's whole suite when the shared file %s changes", (sharedFile) => {
    const repository = createRepository();
    repository.writeFiles({ [sharedFile]: 'export const changed = 1;\n' });

    const { calls } = repository.mutateChanged();

    expect(calls).toEqual([
      '--dir . exec stryker run --dryRunOnly',
      '--dir apps/game exec stryker run --dryRunOnly',
      '--dir apps/web exec stryker run --dryRunOnly',
    ]);
  });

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
      /^--filter @borso-app\/web exec stryker run .*--mutate site\/src\/menu\.core\.ts:1-1$/,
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

  it('runs nothing for a Vitest config in a folder Stryker never starts in', () => {
    const repository = createRepository();
    repository.writeFiles({ 'infra/shared/vitest.config.ts': 'export default { changed: 1 };\n' });

    const { status, calls } = repository.mutateChanged();

    expect(status).toBe(0);
    expect(calls).toEqual([]);
  });

  it('runs nothing for the Vitest config of browser tests, which Stryker never reads', () => {
    const repository = createRepository();
    repository.writeFiles({ 'apps/web/vitest.browser.config.ts': 'export default {};\n' });

    expect(repository.mutateChanged()).toMatchObject({ status: 0, calls: [] });
    expect(repository.readShards()).toEqual(['1/1']);
  });

  it('runs nothing for a main Vitest config where Stryker is given its own', () => {
    const repository = createRepository({
      'apps/web/stryker.config.js':
        "export default { vitest: { configFile: 'vitest.mutation.config.ts' } };\n",
      'apps/web/vitest.mutation.config.ts': 'export default {};\n',
    });
    repository.writeFiles({ 'apps/web/vitest.config.ts': 'export default { changed: 1 };\n' });

    expect(repository.mutateChanged()).toMatchObject({ status: 0, calls: [] });

    repository.writeFiles({ 'apps/web/vitest.mutation.config.ts': 'export default [];\n' });

    expect(repository.mutateChanged().calls).toEqual([
      '--dir apps/web exec stryker run --dryRunOnly',
    ]);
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
    ['the changed line when the hook', 'apps/web/site/src/copy.hook.ts', 'copy.hook.ts:1-1'],
    ['the whole hook when its test alone', 'apps/web/site/src/copy.hook.test.tsx', 'copy.hook.ts'],
  ])('mutates %s changed', (_change, changedPath, mutated) => {
    const repository = createRepository();
    repository.writeFiles({ [changedPath]: 'export const changed = 2;\n' });

    const { calls } = repository.mutateChanged();

    expect(calls.at(-1)?.split('--mutate site/src/')[1]).toBe(mutated);
  });
});

describe('mutate-changed.sh on a file main already has', () => {
  const SOURCE = 'apps/web/site/src/price.core.ts';
  const TEST = 'apps/web/site/src/price.core.test.ts';
  const LINES = [
    'export function add(one: number, other: number): number {',
    '  return one + other;',
    '}',
    '',
    'export function take(one: number, other: number): number {',
    '  return one - other;',
    '}',
    '',
  ];
  const CHANGED = LINES.with(5, '  return one - other - 0;').join('\n');

  function changePrice(files: Record<string, string>): string | undefined {
    const repository = createRepository({
      [SOURCE]: LINES.join('\n'),
      [TEST]: 'first();\nsecond();\n',
    });
    repository.writeFiles(files);
    return repository.mutateChanged().calls[0]?.split('--mutate site/src/')[1];
  }

  it.each([
    ['the whole function around a changed line', { [SOURCE]: CHANGED }, 'price.core.ts:5-7'],
    [
      'no more when its test only gains lines',
      { [SOURCE]: CHANGED, [TEST]: 'first();\nsecond();\nthird();\n' },
      'price.core.ts:5-7',
    ],
    [
      'every line when its test loses one',
      { [SOURCE]: CHANGED, [TEST]: 'first();\n' },
      'price.core.ts',
    ],
    [
      'every line when a part split from its test is new',
      { ['apps/web/site/src/price.sales.core.test.ts']: 'third();\n' },
      'price.core.ts',
    ],
    ['nothing when a comment is added', { [SOURCE]: `// words\n${LINES.join('\n')}` }, undefined],
  ])('mutates %s', (_what, files, mutated) => {
    expect(changePrice(files)).toBe(mutated);
  });
});

describe('mutate-changed.sh on more files than one runner grades in time', () => {
  const FILES = [70, 50, 40, 30, 20].map((kilobytes, index) => ({
    path: `apps/web/site/src/part-${index}.core.ts`,
    content: `export const part = '${'x'.repeat(kilobytes * 1000)}';\n`,
  }));

  it('counts the shards from the size of the changed gated files', () => {
    const repository = createRepository();
    expect(repository.readShards()).toEqual(['1/1']);
    repository.writeFiles(Object.fromEntries(FILES.map(({ path, content }) => [path, content])));
    expect(repository.readShards()).toHaveLength(8);
  });

  it('counts them where no package is installed, as its CI job runs', () => {
    const scripts = mkdtempSync(join(tmpdir(), 'scripts-alone-'));
    directories.push(scripts);
    cpSync(import.meta.dirname, scripts, { recursive: true });
    const repository = createRepository();
    repository.writeFiles({ 'apps/web/site/src/menu.core.test.ts': 'export {};\n' });
    expect(repository.readShards(join(scripts, 'mutate-changed.sh'))).toEqual(['1/1']);
  });

  it('gives each dry run a shard of its own when a shared Stryker file changes', () => {
    const repository = createRepository();
    repository.writeFiles({ 'stryker.shared.js': 'export const changed = 1;\n' });
    const shards = ['1/3', '2/3', '3/3'];
    expect(repository.readShards()).toEqual(shards);
    expect(shards.flatMap((shard) => repository.mutateChanged(0, shard).calls)).toEqual([
      '--dir . exec stryker run --dryRunOnly',
      '--dir apps/game exec stryker run --dryRunOnly',
      '--dir apps/web exec stryker run --dryRunOnly',
    ]);
  });

  it('mutates each file in exactly one shard, and dry-runs the setup alone in the last', () => {
    const repository = createRepository();
    repository.writeFiles(Object.fromEntries(FILES.map(({ path, content }) => [path, content])));
    repository.writeFiles({ 'apps/web/vitest.config.ts': 'export default { changed: 1 };\n' });
    const callsByShard = ['1/3', '2/3', '3/3'].map(
      (shard) => repository.mutateChanged(0, shard).calls,
    );
    const mutatedByShard = callsByShard.map((calls) =>
      calls.flatMap((call) => call.match(/part-\d/g) ?? []),
    );
    expect(mutatedByShard).toEqual([['part-0', 'part-3', 'part-4'], ['part-1', 'part-2'], []]);
    expect(callsByShard.map((calls) => calls.join(' ').includes('--dryRunOnly'))).toEqual([
      false,
      false,
      true,
    ]);
  });

  it('mutates a new workspace once over every shard, never again through its new glob', () => {
    const repository = createRepository();
    repository.writeFiles({
      'apps/fresh/stryker.config.js': "export default { mutate: ['domain/**/*.core.ts'] };\n",
      'apps/fresh/domain/first.core.ts': 'export const first = 11;\n',
      'apps/fresh/domain/second.core.ts': 'export const second = 2;\n',
    });
    const callsByShard = ['1/3', '2/3', '3/3'].map(
      (shard) => repository.mutateChanged(0, shard).calls,
    );
    expect(callsByShard.map((calls) => calls.map((call) => call.split('--mutate ')[1]))).toEqual([
      ['domain/first.core.ts'],
      ['domain/second.core.ts'],
      [],
    ]);
  });

  it('starts each workspace at the shard after the last one served', () => {
    const repository = createRepository();
    repository.writeFiles({
      'apps/game/domain/score.core.ts': 'export const score = 1;\n',
      'apps/web/site/src/menu.core.ts': 'export const menu = 2;\n',
    });
    const callsByShard = ['1/2', '2/2'].map((shard) => repository.mutateChanged(0, shard).calls);
    expect(callsByShard.map((calls) => calls.map((call) => call.split('--mutate ')[1]))).toEqual([
      ['domain/score.core.ts'],
      ['site/src/menu.core.ts:1-1'],
    ]);
  });
});

describe('mutate-changed.sh on a file graded before', () => {
  const TESTED_SOURCE = 'apps/web/site/src/copy.hook.ts';
  const TEST = { 'apps/web/site/src/copy.hook.test.tsx': 'export {};\n' };

  it.each([
    ['its test', 'copy.hook.test.tsx'],
    ['a part split from its test', 'copy.pages.hook.test.tsx'],
  ])('grades a source given by its path when only %s changed', (_what, test) => {
    const repository = createRepository();
    repository.writeFiles({ [`apps/web/site/src/${test}`]: 'export {};\n' });

    const { calls } = repository.mutateChanged(0, '1/1', [TESTED_SOURCE]);

    expect(calls).toEqual([expect.stringMatching(/--mutate site\/src\/copy\.hook\.ts$/)]);
  });

  it('hands Stryker the kills of the last run and no other verdict', () => {
    const repository = createRepository();
    repository.writeFiles(TEST);
    const [first = ''] = repository.mutateChanged().calls;
    const report = `apps/web/${/--incrementalFile (\S+)/.exec(first)?.[1] ?? ''}`;
    const mutants = ['Killed', 'Survived', 'NoCoverage'].map((status) => ({ status }));
    repository.writeFiles({ [report]: JSON.stringify({ files: { 'copy.hook.ts': { mutants } } }) });

    repository.mutateChanged();

    expect(JSON.parse(readFileSync(repository.pathOf(report), 'utf8'))).toEqual({
      files: { 'copy.hook.ts': { mutants: [{ status: 'Killed' }] } },
    });
  });
});
