// @FollowsBlueprint utils-pure-module
import type { HookWorld } from './check.core.ts';

export const ADDED_SPEC_PATTERN = 'docs/features/*/*/spec/spec.md';

export function listBranchAddedFiles(world: HookWorld, pathspec: string): string[] {
  const git = (...args: string[]) =>
    world
      .run('git', [...args, '--', pathspec])
      .stdout.split('\n')
      .filter(Boolean);
  const listAdded = (...base: string[]) => git('diff', '--name-only', '--diff-filter=A', ...base);
  const addedSinceFork = new Set(listAdded('--merge-base', 'origin/main'));
  const absentFromMain = listAdded('origin/main').filter((path) => addedSinceFork.has(path));
  return [...absentFromMain, ...git('ls-files', '--others', '--exclude-standard')];
}
