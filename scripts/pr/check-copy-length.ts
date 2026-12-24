#!/usr/bin/env tsx
import { execFileSync } from 'node:child_process';
import {
  type Catalogue,
  type CatalogueChange,
  describeLongCopy,
  LONG_BY_DESIGN,
  selectLongCopy,
} from './copy-length.core.ts';

const CATALOGUES = ':(glob)apps/*/site/src/i18n/**/*.json';
const LARGEST_FILE_BYTES = 67_108_864;

function runGit(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: LARGEST_FILE_BYTES });
}

const base = process.argv[2];
const before = base === undefined ? 'HEAD' : runGit('merge-base', base, 'HEAD').trim();
const after = base === undefined ? '' : 'HEAD';
const range = base === undefined ? ['--cached', before] : [before, after];

function listChangedCatalogues(filter: string): string[] {
  return runGit(
    'diff',
    '--name-only',
    '--no-renames',
    `--diff-filter=${filter}`,
    ...range,
    '--',
    CATALOGUES,
  )
    .split('\n')
    .filter(Boolean);
}

function readCatalogue(revision: string, path: string): Catalogue {
  return JSON.parse(runGit('show', `${revision}:${path}`));
}

function readChange(path: string, isAdded: boolean): CatalogueChange {
  return {
    path,
    before: isAdded ? {} : readCatalogue(before, path),
    after: readCatalogue(after, path),
  };
}

const long = [
  ...listChangedCatalogues('A').map((path) => readChange(path, true)),
  ...listChangedCatalogues('M').map((path) => readChange(path, false)),
].flatMap((change) => selectLongCopy(change, LONG_BY_DESIGN));

if (long.length > 0) {
  process.stderr.write(`${describeLongCopy(long)}\n`);
  process.exit(1);
}
console.log('[copy-length] no new text is too long');
