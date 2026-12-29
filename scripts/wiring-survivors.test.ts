import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '..');
const PAGE = 'apps/web/site/src/Page.tsx';
const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true });
});

function createBranch(onMain: Record<string, string>, onBranch: Record<string, string>) {
  const directory = mkdtempSync(join(tmpdir(), 'wiring-survivors-'));
  directories.push(directory);
  const environment = {
    ...process.env,
    PATH: `${join(directory, '.fake-bin')}:${process.env.PATH ?? ''}`,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'wiring',
    GIT_AUTHOR_EMAIL: 'wiring@localhost',
    GIT_COMMITTER_NAME: 'wiring',
    GIT_COMMITTER_EMAIL: 'wiring@localhost',
  };
  const writeFiles = (files: Record<string, string>): void => {
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(directory, path)), { recursive: true });
      writeFileSync(join(directory, path), content);
    }
  };
  const runGit = (...args: string[]): void => {
    execFileSync('git', args, { cwd: directory, env: environment });
  };
  writeFiles({ '.fake-bin/pnpm': '#!/usr/bin/env bash\necho "$*"\n', ...onMain });
  chmodSync(join(directory, '.fake-bin/pnpm'), 0o755);
  runGit('init', '-q', '-b', 'main');
  runGit('add', '-A');
  runGit('commit', '-qm', 'main');
  writeFiles(onBranch);
  return (app = 'apps/web') =>
    spawnSync(join(ROOT, 'scripts/wiring-survivors.sh'), ['main', app], {
      cwd: directory,
      env: environment,
      encoding: 'utf8',
    });
}

// @FollowsBlueprint test-pure-unit
describe('wiring-survivors.sh', () => {
  it('grades the changed lines of a page, and the whole of a new component', () => {
    const run = createBranch(
      { [PAGE]: 'a\nb\nc\nd\n' },
      { [PAGE]: 'a\nB\nc\nd\ne\nf\n', 'apps/web/site/src/New.tsx': 'x\n' },
    );

    expect(run().stdout).toBe(
      'exec stryker run ../../stryker.wiring.config.js --mutate site/src/Page.tsx:2-2,site/src/Page.tsx:5-6,site/src/New.tsx\n',
    );
  });

  it('grades a condition whole when one of its lines changed', () => {
    const run = createBranch(
      { [PAGE]: 'const a = b ||\n  c;\n' },
      { [PAGE]: 'const a = b ||\n  d;\n' },
    );

    expect(run().stdout).toContain('--mutate site/src/Page.tsx:1-2\n');
  });

  it('runs nothing for a test, a hook or a plain module', () => {
    const run = createBranch(
      { [PAGE]: 'a\nb\n' },
      {
        'apps/web/site/src/Page.test.tsx': 'x\n',
        'apps/web/site/src/copy.hook.tsx': 'x\n',
        'apps/web/site/src/menu.core.ts': 'x\n',
      },
    );

    expect(run()).toMatchObject({
      status: 0,
      stdout: '[wiring-survivors] apps/web: no component or page changed since main\n',
    });
  });

  it('refuses an app that has no site', () => {
    expect(createBranch({ [PAGE]: 'a\n' }, {})('apps/wbe')).toMatchObject({
      status: 2,
      stderr: '[wiring-survivors] no site in apps/wbe\n',
    });
  });
});

const SCREEN = `export function Screen({ isOpen, close, label }) {
  track(label);
  void track(label);
  const save = async () => {
    await track(label);
    return void track(label);
  };
  return (
    <main className={label} key={label}>
      <Icon name={label} />
      <Sheet isOpen={isOpen} onClose={close} label={label} />
      {label === null ? null : <p>{label}</p>}
      {isOpen ? <Sheet isCompact inert label="x" /> : null}
    </main>
  );
}`;

async function listMutants(source: string): Promise<string[]> {
  const config = await import('../stryker.wiring.config.js');
  const fromStryker = createRequire(
    createRequire(import.meta.url).resolve('@stryker-mutator/core'),
  );
  const instrumenterFolder = dirname(fromStryker.resolve('@stryker-mutator/instrumenter'));
  const load = (path: string) => import(join(instrumenterFolder, path));
  const [{ Instrumenter }, { createParser }, { print }, { transform }] = await Promise.all(
    ['instrumenter.js', 'parsers/index.js', 'printers/index.js', 'transformers/index.js'].map(load),
  );
  const logger = { info: String, warn: String, debug: String, isDebugEnabled: () => false };
  const [ignorer] = config.strykerPlugins;
  const { mutants } = await new Instrumenter(logger, createParser, print, transform).instrument(
    [{ name: 'Screen.tsx', content: source, mutate: true }],
    { ignorers: [ignorer?.value], ...config.default.mutator, plugins: null },
  );
  return mutants
    .filter(({ status }: { status?: string }) => status !== 'Ignored')
    .map(
      ({ replacement, location }: { replacement: string; location: { start: { line: number } } }) =>
        `${location.start.line + 1} ${replacement}`,
    );
}

describe('stryker.wiring.config.js', () => {
  it('cuts a call, a component, a handler and a condition, and no drawing or label', async () => {
    expect(await listMutants(SCREEN)).toEqual([
      '2 undefined',
      '3 undefined',
      '5 undefined',
      '11 {null}',
      '11 undefined',
      '11 undefined',
      '12 true',
      '12 false',
      '13 true',
      '13 false',
      '13 isCompact={undefined}',
    ]);
  });

  it('fails the run on one unnoticed wire', async () => {
    const { default: config } = await import('../stryker.wiring.config.js');

    expect(config.thresholds.break).toBe(100);
  });
});
