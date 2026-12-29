import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { indexOwnStarts, listChangedWires } from './changed-wires.core.ts';

const ROOT = resolve(import.meta.dirname, '..');
const PAGE = 'apps/web/site/src/Page.tsx';
const FAKE_STRYKER = `#!/usr/bin/env bash
arguments="$*"
echo "in \${PWD##*/} \${arguments##*--mutate } \${DATABASE_URL-no database}"
echo "$(cat "$WIRING_KEYS")"
[ -e .stryker-stops ] || touch "$WIRING_KEYS.graded"
[ ! -e .survivor ]
`;
const directories: string[] = [];

afterEach(() => {
  vi.unstubAllEnvs();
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
  writeFiles({ '.fake-bin/pnpm': FAKE_STRYKER, ...onMain });
  chmodSync(join(directory, '.fake-bin/pnpm'), 0o755);
  runGit('init', '-q', '-b', 'main');
  runGit('add', '-A');
  runGit('commit', '-qm', 'main');
  writeFiles(onBranch);
  return (...scopes: string[]) =>
    spawnSync(join(ROOT, 'scripts/wiring-survivors.sh'), ['main', ...scopes], {
      cwd: directory,
      env: { ...environment, PG_VERSION: 'none', DATABASE_URL: 'of-the-shell' },
      encoding: 'utf8',
    });
}

// @FollowsBlueprint test-pure-unit
describe('wiring-survivors.sh', () => {
  it('cuts the changed lines of a file, and every line of a new one, whatever they are called', () => {
    const run = createBranch(
      { [PAGE]: 'a();\nb();\n' },
      { [PAGE]: 'a();\nB();\n', 'apps/web/site/src/new.hook.ts': 'c();\nd();\n' },
    );

    expect(run()).toMatchObject({
      status: 0,
      stdout: [
        'in web site/src/Page.tsx,site/src/new.hook.ts no database',
        JSON.stringify({
          'site/src/Page.tsx': { 'statement 2:0-2:4': { line: 2, column: 0 } },
          'site/src/new.hook.ts': {
            'statement 1:0-1:4': { line: 1, column: 0 },
            'statement 2:0-2:4': { line: 2, column: 0 },
          },
        }),
        '',
      ].join('\n'),
    });
  });

  it('grades the paths it is given, and the files of each workspace in a run of its own', () => {
    const run = createBranch(
      { [PAGE]: 'a();\n' },
      { [PAGE]: 'b();\n', 'scripts/a.ts': 'a();\n', 'packages/shared/a.ts': 'a();\n' },
    );

    expect(run('scripts').stdout).toContain('scripts/a.ts no database');
    expect(run('scripts').stdout).not.toContain('in web');
    expect(run().stdout.match(/^in /gmu)).toHaveLength(3);
  });

  it('exits 1 when one run found a line no test would miss, and still makes the others', () => {
    const run = createBranch(
      { [PAGE]: 'a();\n' },
      { [PAGE]: 'b();\n', 'apps/web/.survivor': '', 'scripts/a.ts': 'a();\n' },
    );

    expect(run()).toMatchObject({ status: 1 });
    expect(run().stdout).toContain('scripts/a.ts no database');
  });

  it('names each changed file it did not grade', () => {
    const run = createBranch(
      { [PAGE]: 'a();\n' },
      {
        'apps/web/site/src/tokens.css': 'a{}\n',
        'apps/web/site/src/song.types.ts': 'export type A = string;\n',
        'docs/a.md': 'a\n',
      },
    );

    expect(run()).toMatchObject({
      status: 0,
      stdout: [
        '[wiring-survivors] 2 changed file(s) not graded, so no test is known to hold them',
        'apps/web/site/src/tokens.css  (not TypeScript)',
        'apps/web/site/src/song.types.ts  (nothing to cut on its changed lines)',
        '',
      ].join('\n'),
    });
  });

  it('names the files of a run that stopped before its verdict, and exits 1', () => {
    const run = createBranch(
      { [PAGE]: 'a();\n' },
      { [PAGE]: 'b();\n', 'apps/web/.stryker-stops': '' },
    );

    expect(run().status).toBe(1);
    expect(run().stdout).toContain(`${PAGE}  (its run stopped before a verdict)`);
  });

  it('names each changed line no cut removes, beside the lines it graded', () => {
    const run = createBranch(
      { [PAGE]: 'a();\n' },
      { [PAGE]: 'function f(a) {\n  switch (a) {\n    case 1:\n      b();\n  }\n}\n' },
    );

    expect(run().status).toBe(0);
    expect(run().stdout).toContain('"statement 4:6-4:10"');
    expect(run().stdout).toContain(
      [
        '[wiring-survivors] 1 changed line(s) not graded, because no cut removes them',
        `${PAGE}:2  switch (a) {`,
        '',
      ].join('\n'),
    );
  });

  it('names an API file as not graded when its database cannot start', () => {
    const run = createBranch({ [PAGE]: 'a();\n' }, { 'apps/web/api/src/a.service.ts': 'a();\n' });

    expect(run().status).toBe(1);
    expect(run().stdout).toContain(
      'apps/web/api/src/a.service.ts  (its run stopped before a verdict)',
    );
    expect(run().stdout).not.toContain('of-the-shell');
  });

  it('says that nothing changed, and refuses a path that does not exist', () => {
    const run = createBranch({ [PAGE]: 'a();\n' }, {});

    expect(run()).toMatchObject({
      status: 0,
      stdout: '[wiring-survivors] no code changed since main\n',
    });
    expect(run('apps/wbe')).toMatchObject({
      status: 2,
      stderr: '[wiring-survivors] no path apps/wbe from the root\n',
    });
  });
});

const SCREEN = `export function Screen({ isOpen, close, label }) {
  void track(label);
  untouched(label);
  const save = isOpen;
  useWrite({ onSuccess: close, scope });
  if (isOpen) throw label;
  from(table, [isOpen, label]).where(isOpen).limit(1);
  return (
    <main className={label}>
      <Sheet isCompact onClose={close} />
      <p>{label}</p>
      <p className={label}>{untouched}</p>
    </main>
  );
}
for (const label of labels) print(label);
`;
const CHANGED_LINES = [
  { first: 1, last: 2 },
  { first: 4, last: 11 },
  { first: 16, last: 16 },
];

const keysFolder = mkdtempSync(join(tmpdir(), 'wiring-config-'));
const keysFile = join(keysFolder, 'wires.json');
writeFileSync(
  keysFile,
  JSON.stringify({
    'Screen.tsx': indexOwnStarts(listChangedWires('Screen.tsx', SCREEN, CHANGED_LINES)),
  }),
);
vi.stubEnv('WIRING_KEYS', keysFile);
const { default: config } = await import('../stryker.wiring.config.js');
rmSync(keysFolder, { recursive: true });

async function listCuts(): Promise<readonly string[]> {
  const fromStryker = createRequire(
    createRequire(import.meta.url).resolve('@stryker-mutator/core'),
  );
  const instrumenterFolder = dirname(fromStryker.resolve('@stryker-mutator/instrumenter'));
  const load = (path: string) => import(join(instrumenterFolder, path));
  const [{ Instrumenter }, { createParser }, { print }, { transform }] = await Promise.all(
    ['instrumenter.js', 'parsers/index.js', 'printers/index.js', 'transformers/index.js'].map(load),
  );
  const logger = { info: String, warn: String, debug: String, isDebugEnabled: () => false };
  const { mutants } = await new Instrumenter(logger, createParser, print, transform).instrument(
    [{ name: 'Screen.tsx', content: SCREEN, mutate: true }],
    { ignorers: [], excludedMutations: [], plugins: null },
  );
  return mutants.map(
    ({ replacement, location }: { replacement: string; location: { start: { line: number } } }) =>
      `${String(location.start.line + 1)} ${replacement}`,
  );
}

describe('stryker.wiring.config.js', () => {
  it('cuts each wire on a changed line, and leaves the others', async () => {
    expect(await listCuts()).toEqual([
      '2 ;',
      '4 undefined',
      '5 ;',
      '5 ...{}',
      '5 ...{}',
      '6 true',
      '6 false',
      '6 ;',
      '7 ;',
      '7 from(table, [isOpen, label]).where(isOpen)',
      '7 from(table, [isOpen, label])',
      '7 undefined',
      '7 undefined',
      '8 ;',
      '9 {...{}}',
      '10 {null}',
      '10 {...{}}',
      '10 {...{}}',
      '11 {null}',
      '16 []',
      '16 ;',
    ]);
  });

  it('grades what runs once at load, and fails the run on one unnoticed wire', () => {
    expect(config.ignoreStatic).toBe(false);
    expect(config.thresholds.break).toBe(100);
  });
});

describe('vitest.wiring.config.js', () => {
  it('counts a cut as noticed only when its test fails twice', async () => {
    const { default: wiring } = await import('../vitest.wiring.config.js');
    const suites = wiring.test?.projects ?? [];
    const failsTwice: unknown = expect.objectContaining({ retry: 1 });

    expect(suites.length).toBeGreaterThan(0);
    expect(suites).toEqual(suites.map(() => expect.objectContaining({ test: failsTwice })));
  });
});
