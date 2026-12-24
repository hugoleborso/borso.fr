#!/usr/bin/env tsx
import { execFileSync } from 'node:child_process';
import {
  type CatalogueFile,
  describeLongCopy,
  LONG_BY_DESIGN,
  selectLongCopy,
} from './copy-length.core.ts';

const CATALOGUES = ':(glob)apps/*/site/src/i18n/**/*.json';
const LARGEST_FILE_BYTES = 67_108_864;

function runGit(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: LARGEST_FILE_BYTES });
}

function readStaged(path: string): CatalogueFile {
  return { path, texts: JSON.parse(runGit('show', `:${path}`)) };
}

const long = runGit('ls-files', '--', CATALOGUES)
  .split('\n')
  .filter(Boolean)
  .map(readStaged)
  .flatMap((catalogue) => selectLongCopy(catalogue, LONG_BY_DESIGN));

if (long.length > 0) {
  process.stderr.write(`${describeLongCopy(long)}\n`);
  process.exit(1);
}
console.log('[copy-length] no interface text is too long');
