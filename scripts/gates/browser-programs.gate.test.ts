import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../..');
const MODULE = 'site/src/lib/planted.core.ts';
const WORKER = 'site/src/sw/main.worker.ts';
const PUBLIC_WORKER = 'site/public/sw.js';
const TYPE_CHECK_LIMIT_MS = 60_000;

interface Planted {
  readonly shared: string;
  readonly at: string;
  readonly code: string;
  readonly names: string;
}

const REFUSED: Readonly<Record<string, Planted>> = {
  'the sort of the defect, in a site': {
    shared: 'site-program',
    at: MODULE,
    code: 'export const planted = [3, 1].toSorted();',
    names: "Property 'toSorted' does not exist",
  },
  'the same sort, in the rules a site shares with its API': {
    shared: 'site-program',
    at: 'domain/planted.core.ts',
    code: 'export const planted = [3, 1].toSorted();',
    names: "Property 'toSorted' does not exist",
  },
  'the same sort, in a service worker': {
    shared: 'worker-program',
    at: WORKER,
    code: 'export const planted = [3, 1].toSorted();',
    names: "Property 'toSorted' does not exist",
  },
  'the same sort, in a service worker written in the public folder': {
    shared: 'public-worker-program',
    at: PUBLIC_WORKER,
    code: "self.addEventListener('install', () => [3, 1].toSorted());",
    names: "Property 'toSorted' does not exist",
  },
  'the same sort, in a script deeper in the public folder': {
    shared: 'public-worker-program',
    at: 'site/public/workers/order.mjs',
    code: '[3, 1].toSorted();',
    names: "Property 'toSorted' does not exist",
  },
  'the same sort on a list whose type nobody wrote, in the public folder': {
    shared: 'public-worker-program',
    at: PUBLIC_WORKER,
    code: 'function listNewestFirst(entries) { return entries.toSorted(); }\nlistNewestFirst([3, 1]);',
    names: "Parameter 'entries' implicitly has an 'any' type",
  },
  'a function of Node, in a site': {
    shared: 'site-program',
    at: MODULE,
    code: "export const planted = Buffer.from('game');",
    names: "Cannot find name 'Buffer'",
  },
  'a module of Node, in a site': {
    shared: 'site-program',
    at: MODULE,
    code: "import { readFileSync } from 'node:fs';\nexport const planted = readFileSync('game');",
    names: "Cannot find name 'node:fs'",
  },
  'a server module of the shared package, in a site': {
    shared: 'site-program',
    at: MODULE,
    code: "export { connectReader } from '@borso/shared/persistence/database/database-reader';",
    names: "Cannot find module '@borso/shared/persistence/database/database-reader'",
  },
};

describe('the programs that judge what a browser runs', () => {
  let folder = '';

  beforeAll(() => {
    folder = mkdtempSync(join(tmpdir(), 'browser-programs-'));
    for (const shared of ['node_modules', 'packages'])
      symlinkSync(join(ROOT, shared), join(folder, shared));
  });

  afterAll(() => rmSync(folder, { recursive: true }));

  function checkTypes(app: string, { shared, at, code }: Omit<Planted, 'names'>): string {
    const home = join(folder, 'apps', app);
    mkdirSync(dirname(join(home, at)), { recursive: true });
    symlinkSync(join(ROOT, 'apps/skull-king/node_modules'), join(home, 'node_modules'));
    writeFileSync(join(home, at), `${code}\n`);
    writeFileSync(
      join(home, 'tsconfig.json'),
      JSON.stringify({ extends: `../../packages/shared/build/${shared}.tsconfig.json` }),
    );
    return spawnSync(join(ROOT, 'node_modules/.bin/tsc'), ['-p', home], { encoding: 'utf8' })
      .stdout;
  }

  it.each(Object.entries(REFUSED).map(([way, planted], index) => ({ way, planted, index })))(
    'refuse $way',
    ({ planted, index }) => {
      expect(checkTypes(`refused-${String(index)}`, planted)).toContain(planted.names);
    },
    TYPE_CHECK_LIMIT_MS,
  );

  it(
    'accept an older sort and the one value Vite writes into the built file',
    () => {
      const code =
        'export const planted = [...[3, 1]].sort();\nexport const mode = process.env.NODE_ENV;';
      expect(checkTypes('accepted', { shared: 'site-program', at: MODULE, code })).toBe('');
    },
    TYPE_CHECK_LIMIT_MS,
  );
});
