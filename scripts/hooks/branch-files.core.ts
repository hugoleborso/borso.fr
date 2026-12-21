// @FollowsBlueprint utils-pure-module
import type { HookWorld } from './check.core.ts';

export const ADDED_SPEC_PATTERN = 'docs/features/*/*/spec/spec.md';

export function listBranchAddedFiles(world: HookWorld, pathspec: string): string[] {
  const git = (...args: string[]) => world.run('git', [...args, '--', pathspec]).stdout;
  const added = `${git('diff', '--name-only', '--diff-filter=A', 'origin/main')}${git('ls-files', '--others', '--exclude-standard')}`;
  return added.split('\n').filter((path) => path !== '');
}
