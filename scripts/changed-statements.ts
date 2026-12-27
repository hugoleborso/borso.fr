import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { type FileDiff, listChangedStatements, readDiff } from './changed-statements.core.ts';
import { listSourcesOf } from './tested-sources.core.ts';

const [mergeBase = '', directory = '.', ...files] = process.argv.slice(2);

function readGit(...args: readonly string[]): string {
  return execFileSync('git', args, { encoding: 'utf8' });
}

function isInMergeBase(path: string): boolean {
  return readGit('ls-tree', '--name-only', mergeBase, '--', path) !== '';
}

function diffOf(path: string): FileDiff {
  return readDiff(readGit('diff', '--unified=0', '--no-renames', mergeBase, '--', path));
}

function isTestWeaker(path: string): boolean {
  const folder = dirname(path);
  const before = readGit('ls-tree', '--name-only', mergeBase, '--', `${folder}/`).split('\n');
  const now = readdirSync(folder).map((name) => join(folder, name));
  const files = new Set([...before, ...now]);
  return [...files]
    .filter((file) => listSourcesOf(file, files).includes(path))
    .some((test) => (isInMergeBase(test) ? diffOf(test).hasRemovedLines : existsSync(test)));
}

function listPatterns(file: string): readonly string[] {
  const path = join(directory, file);
  if (!isInMergeBase(path) || isTestWeaker(path)) return [file];
  const statements = listChangedStatements(path, readFileSync(path, 'utf8'), diffOf(path).changed);
  return statements.map(({ first, last }) => `${file}:${first}-${last}`);
}

console.log(files.flatMap(listPatterns).join(','));
