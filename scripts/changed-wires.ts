import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readDiff } from './changed-statements.core.ts';
import { widenToWires } from './changed-wires.core.ts';

const [mergeBase = '', app = '', ...files] = process.argv.slice(2);

function readGit(...args: readonly string[]): string {
  return execFileSync('git', args, { encoding: 'utf8' });
}

function listPatterns(file: string): readonly string[] {
  const path = join(app, file);
  if (readGit('ls-tree', '--name-only', mergeBase, '--', path) === '') return [file];
  const { changed } = readDiff(
    readGit('diff', '--unified=0', '--no-renames', mergeBase, '--', path),
  );
  return widenToWires(path, readFileSync(path, 'utf8'), changed).map(
    ({ first, last }) => `${file}:${String(first)}-${String(last)}`,
  );
}

console.log([...new Set(files.flatMap(listPatterns))].join(','));
