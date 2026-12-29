import { execFileSync } from 'node:child_process';
import { REPOSITORY_ROOT } from './blueprints/blueprint-scan.js';

const MERGED_REVISION = 'MERGE_HEAD';

// @FollowsBlueprint adapter-external-service
export function git(argumentList: readonly string[]): string {
  return execFileSync('git', argumentList, {
    cwd: REPOSITORY_ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function isMerging(): boolean {
  try {
    git(['rev-parse', '-q', '--verify', MERGED_REVISION]);
    return true;
  } catch {
    return false;
  }
}

function listPaths(diffArguments: readonly string[]): string[] {
  return git(['diff', '-z', '--name-only', ...diffArguments])
    .split('\0')
    .filter((filePath) => filePath.length > 0);
}

export function listPathsOfThisBranch(
  diffArguments: readonly string[],
  revision: string,
): string[] {
  const sinceRevision = listPaths([...diffArguments, revision]);
  if (!isMerging()) return sinceRevision;
  const broughtByThisBranch = new Set(listPaths([...diffArguments, MERGED_REVISION]));
  return sinceRevision.filter((filePath) => broughtByThisBranch.has(filePath));
}

const ADDED_SINCE_FLAG = '--added-since=';
export type RenameDetection = '--find-renames' | '--find-renames=100%';

export function listAddedPaths(renameDetection: RenameDetection): string[] {
  const addedFiles = ['--diff-filter=A', renameDetection];
  const baseReference = process.argv
    .find((argument) => argument.startsWith(ADDED_SINCE_FLAG))
    ?.slice(ADDED_SINCE_FLAG.length);
  if (baseReference !== undefined) {
    return listPaths([...addedFiles, '--merge-base', baseReference, 'HEAD']);
  }
  return listPathsOfThisBranch(['--cached', ...addedFiles], 'HEAD');
}
