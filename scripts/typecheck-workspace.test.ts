import { spawn, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const SCRIPT = 'scripts/typecheck-workspace.sh';
const TOOLS = resolve(import.meta.dirname, '../node_modules');

const CONFIGURATION = {
  compilerOptions: {
    target: 'ES2022',
    module: 'ESNext',
    moduleResolution: 'Bundler',
    strict: true,
    skipLibCheck: true,
    isolatedModules: true,
    types: [],
  },
  include: ['src'],
};

const READS_PRICE = "import { price } from './price';\nexport const cents: number = price();\n";
const PRICE_IN_CENTS = 'export const price = () => 1;\n';
const PRICE_AS_TEXT = "export const price = () => '1';\n";
const LIBRARY = 'node_modules/library/index.d.ts';
const GLOBAL_COUNT = 'export as namespace Library;\nexport interface Row { count: number }\n';
const GLOBAL_TEXT = GLOBAL_COUNT.replace('number', 'string');

const SECONDS_WAITED = /^\[typecheck\] \d+ s in .+\n/mu;

describe('a type check that keeps its state', () => {
  let root = '';

  function write(files: Readonly<Record<string, string>>): void {
    for (const [path, content] of Object.entries(files)) {
      const file = join(root, 'apps/demo', path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, content);
    }
  }

  function installLockfile(content: string): void {
    writeFileSync(join(root, 'node_modules/.pnpm/lock.yaml'), content);
  }

  async function readCheck(
    environment = {},
    configurations: string[] = [],
  ): Promise<{ status: unknown; output: string }> {
    const run = spawn(join(root, SCRIPT), configurations, {
      cwd: join(root, 'apps/demo'),
      env: { ...process.env, CI: '', ...environment },
    });
    let output = '';
    run.stdout.on('data', (chunk) => (output += String(chunk)));
    run.stderr.on('data', (chunk) => (output += String(chunk)));
    const status = await new Promise((done) => run.on('close', done));
    return { status, output };
  }

  async function check(environment = {}): Promise<string> {
    const { status, output } = await readCheck(environment);
    const answer = output.replace(SECONDS_WAITED, '');
    return status === 0 ? `clean${answer}` : answer;
  }

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'typecheck-workspace-'));
    mkdirSync(join(root, 'scripts'));
    mkdirSync(join(root, 'node_modules/.pnpm'), { recursive: true });
    mkdirSync(join(root, 'node_modules/.bin'));
    copyFileSync(SCRIPT, join(root, SCRIPT));
    symlinkSync(join(TOOLS, '.bin/tsc'), join(root, 'node_modules/.bin/tsc'));
    symlinkSync(join(TOOLS, 'typescript'), join(root, 'node_modules/typescript'));
    installLockfile('first');
    write({
      'tsconfig.json': JSON.stringify(CONFIGURATION),
      'src/price.ts': PRICE_IN_CENTS,
      'src/reads.ts': READS_PRICE,
    });
  });

  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it.each<[string, Record<string, string>, Record<string, string>, string]>([
    [
      'the file that changed',
      {},
      { 'src/price.ts': 'export const price = (): number => "1";\n' },
      'src/price.ts(1,36): error TS2322',
    ],
    [
      'a file that reads it',
      {},
      { 'src/price.ts': PRICE_AS_TEXT },
      'src/reads.ts(2,14): error TS2322',
    ],
    [
      'a file that reads a type made global, which TypeScript 7.0.2 missed',
      {
        'src/held.ts': 'export {};\ndeclare global { interface Held { count: number } }\n',
        'src/user.ts': 'export const count = (held: Held): number => held.count;\n',
      },
      { 'src/held.ts': 'export {};\ndeclare global { interface Held { count: string } }\n' },
      'src/user.ts(1,46): error TS2322',
    ],
    [
      'every file, for an option turned on',
      { 'src/list.ts': 'export const first = (list: string[]): string => list[0];\n' },
      {
        'tsconfig.json': JSON.stringify({
          ...CONFIGURATION,
          compilerOptions: { ...CONFIGURATION.compilerOptions, noUncheckedIndexedAccess: true },
        }),
      },
      'src/list.ts(1,50): error TS2322',
    ],
  ])('sees an error in %s', async (_name, before, after, expected) => {
    write(before);
    expect(await check()).toBe('clean');
    write(after);
    expect(await check()).toContain(expected);
    expect(await check()).toContain(expected);
  });

  it('writes the types of the API again when somebody erased them', async () => {
    const outDir = 'node_modules/.cache/api-types';
    write({
      'tsconfig.api.json': JSON.stringify({
        compilerOptions: { declaration: true, emitDeclarationOnly: true, rootDir: '.', outDir },
        files: ['app.ts'],
      }),
      'app.ts': 'export const port = 1;',
    });
    const written = join(root, 'apps/demo', outDir, 'app.d.ts');
    await readCheck({}, ['tsconfig.api.json']);
    rmSync(written);
    await readCheck({}, ['tsconfig.api.json']);
    expect(existsSync(written)).toBe(true);
  });

  it('tells the seconds the caller waited', async () => {
    const { output } = await readCheck();
    expect(output).toMatch(/^\[typecheck\] \d+ s in apps\/demo\n$/u);
  });

  it('sees a file that is gone', async () => {
    expect(await check()).toBe('clean');
    rmSync(join(root, 'apps/demo/src/price.ts'));
    expect(await check()).toContain('src/reads.ts(1,23): error TS2307');
  });

  it('does not repeat an error already repaired, which TypeScript 7.1.2 does on its own', async () => {
    write({
      'src/library.ts': "export const version = '1.0';\n",
      'src/added.ts':
        "import './library';\ndeclare module './library' { const version: string; }\n",
    });
    expect(await check()).toContain('error TS2451');
    write({ 'src/added.ts': "import './library';\n" });
    expect(await check()).toBe('clean');
  });

  it('follows a switch of branch, both ways', async () => {
    expect(await check()).toBe('clean');
    write({ 'src/price.ts': PRICE_AS_TEXT });
    expect(await check()).toContain('error TS2322');
    write({ 'src/price.ts': PRICE_IN_CENTS });
    expect(await check()).toBe('clean');
    write({ 'src/price.ts': PRICE_AS_TEXT });
    expect(await check()).toContain('error TS2322');
  });

  it('starts from nothing when a dependency is installed, whose global types tsc does not follow', async () => {
    write({
      [LIBRARY]: GLOBAL_COUNT,
      'src/imports.ts': "import type {} from 'library';\n",
      'src/user.ts': 'export const count = (row: Library.Row): number => row.count;\n',
    });
    expect(await check()).toBe('clean');
    write({ [LIBRARY]: GLOBAL_TEXT });
    installLockfile('second');
    expect(await check()).toContain('src/user.ts(1,52): error TS2322');
  });

  it('answers each of several checks at once, and keeps one whole state', async () => {
    expect(await check()).toBe('clean');
    write({ 'src/price.ts': PRICE_AS_TEXT });
    const answers = await Promise.all(Array.from({ length: 4 }, async () => await check()));
    for (const answer of answers) expect(answer).toContain('error TS2322');
    expect(readdirSync(join(root, 'apps/demo/node_modules/.cache/typecheck'))).toHaveLength(1);
    write({ 'src/price.ts': PRICE_IN_CENTS });
    expect(await check()).toBe('clean');
  });

  it('keeps what shows that its state hid an error, when a check from nothing finds it', async () => {
    write({
      [LIBRARY]: GLOBAL_COUNT,
      'src/imports.ts': "import type {} from 'library';\n",
      'src/user.ts': 'export const count = (row: Library.Row): number => row.count;\n',
    });
    expect(await check()).toBe('clean');
    write({ [LIBRARY]: GLOBAL_TEXT });
    expect(await check()).toBe('clean');

    const answer = await check({ TYPECHECK_FROM_NOTHING: '1' });

    expect(answer).toContain('src/user.ts(1,52): error TS2322');
    expect(answer).toContain('The state kept here hides this error');
    const witnesses = join(root, 'apps/demo/node_modules/.cache/typecheck-hidden-errors');
    const [witness = ''] = readdirSync(witnesses);
    expect(readdirSync(join(witnesses, witness))).toContain('state.tsbuildinfo');
  });

  it('accuses no state that sees the error too', async () => {
    expect(await check()).toBe('clean');
    write({ 'src/price.ts': PRICE_AS_TEXT });
    expect(await check({ TYPECHECK_FROM_NOTHING: '1' })).not.toContain('hides this error');
  });

  it('keeps no state when asked to check from nothing', async () => {
    expect(await check({ TYPECHECK_FROM_NOTHING: '1' })).toBe('clean');
    expect(readdirSync(join(root, 'apps/demo/node_modules/.cache/typecheck'))).toEqual([]);
    write({ 'src/price.ts': PRICE_AS_TEXT });
    expect(await check({ TYPECHECK_FROM_NOTHING: '1' })).toContain('error TS2322');
  });

  it('covers a repository that makes no type of its own global by name, the change tsc misses', () => {
    const named = spawnSync(
      'git',
      ['grep', '-lE', String.raw`^\s*export as namespace`, '--', '*.ts'],
      {
        encoding: 'utf8',
      },
    );
    expect(named.stdout).toBe('');
  });

  it('is what every workspace calls, so none types tsc by hand', () => {
    const typed = spawnSync('git', ['grep', '-nE', '"typecheck.*tsc ', '--', '*package.json'], {
      encoding: 'utf8',
    });
    expect(typed.stdout).toBe('');
    expect(typed.status).toBe(1);
  });
});
