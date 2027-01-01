import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '..');
const WORKER_TYPES =
  '/// <reference path="../../../../packages/shared/build/public-worker-globals.d.ts" />';
const LINT_LIMIT_MS = 60_000;

const REFUSED = [
  {
    way: 'the rules of a game take a sort from the API',
    at: 'apps/one/domain/scores.core.ts',
    lines: [
      "import { sortScores } from '@api/games/scores.core';",
      'export const scores = sortScores([1]);',
    ],
    code: 'no-restricted-imports',
  },
  {
    way: 'the same rules, deeper, reach the API by its folder',
    at: 'apps/two/domain/games/rules/scores.core.ts',
    lines: [
      "import { sortScores } from '../../../api/src/games/scores.core';",
      'export const scores = sortScores([1]);',
    ],
    code: 'no-restricted-imports',
  },
  {
    way: 'a service worker sorts what a message brings, whose type is any',
    at: 'apps/three/site/public/sw.js',
    lines: [
      WORKER_TYPES,
      "self.addEventListener('message', (event) => {",
      '  event.waitUntil(event.data.entries.toSorted());',
      '});',
    ],
    code: 'no-unsafe-call',
  },
  {
    way: 'a service worker sorts a list its author typed any',
    at: 'apps/four/site/public/sw.js',
    lines: [
      WORKER_TYPES,
      '/** @type {(entries: any) => unknown} */',
      'export const listNewestFirst = (entries) => entries.toSorted();',
    ],
    code: 'no-unsafe-call',
  },
  {
    way: 'a service worker takes the functions of a newer engine',
    at: 'apps/five/site/public/sw.js',
    lines: [
      '/// <reference lib="es2023" />',
      WORKER_TYPES,
      'export const sorted = [1].toSorted();',
    ],
    code: 'no-warning-comments',
  },
  {
    way: 'a service worker that tsc is told to skip',
    at: 'apps/six/site/public/sw.js',
    lines: ['// @ts-nocheck', WORKER_TYPES, 'export const sorted = [1].toSorted();'],
    code: 'no-warning-comments',
  },
];

const ACCEPTED = {
  at: 'apps/seven/site/public/sw.js',
  lines: [
    WORKER_TYPES,
    "self.addEventListener('activate', (event) => {",
    '  event.waitUntil(self.clients.claim());',
    '});',
  ],
};

// @FollowsBlueprint test-lint-rule
describe('the code of a browser that tsc cannot judge alone', () => {
  let report = '';
  let folder = '';

  beforeAll(() => {
    folder = mkdtempSync(join(tmpdir(), 'browser-code-'));
    copyFileSync(join(ROOT, '.oxlintrc.json'), join(folder, '.oxlintrc.json'));
    for (const entry of ['node_modules', 'lint-rules', 'packages'])
      symlinkSync(join(ROOT, entry), join(folder, entry));
    for (const { at, lines } of [...REFUSED, ACCEPTED]) {
      mkdirSync(dirname(join(folder, at)), { recursive: true });
      writeFileSync(join(folder, at), `${lines.join('\n')}\n`);
    }
    report = spawnSync(
      join(ROOT, 'node_modules/.bin/oxlint'),
      ['--type-aware', '--format=unix', 'apps'],
      { cwd: folder, encoding: 'utf8' },
    ).stdout;
  }, LINT_LIMIT_MS);

  afterAll(() => rmSync(folder, { recursive: true }));

  const listReported = (at) => report.split('\n').filter((line) => line.startsWith(`${at}:`));

  it.each(REFUSED)('refuses $way', ({ at, code }) => {
    expect(listReported(at).join('\n')).toContain(code);
  });

  it('accepts a service worker whose types are known', () => {
    expect(listReported(ACCEPTED.at)).toEqual([]);
  });
});
