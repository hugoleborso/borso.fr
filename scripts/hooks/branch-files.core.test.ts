import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { listBranchAddedFiles } from './branch-files.core.ts';
import type { HookWorld } from './check.core.ts';

function runIn(directory: string, command: string, args: readonly string[]) {
  const result = spawnSync(command, args, { cwd: directory, encoding: 'utf8' });
  return { status: result.status ?? 1, stdout: result.stdout, stderr: result.stderr };
}

function buildRepository(files: readonly string[]): HookWorld {
  const directory = mkdtempSync(join(tmpdir(), 'branch-added-'));
  const git = (...args: string[]) => runIn(directory, 'git', args);
  git('init', '-q');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'base');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  for (const file of files) {
    mkdirSync(dirname(join(directory, file)), { recursive: true });
    writeFileSync(join(directory, file), 'x\n');
  }
  git('add', files[0] ?? '.');
  return {
    projectDirectory: directory,
    readEnvironment: () => undefined,
    readText: () => null,
    run: (command, args) => runIn(directory, command, args),
  };
}

// @FollowsBlueprint test-pure-unit
describe('listBranchAddedFiles, through real git, since a faked git answers any pathspec', () => {
  const staged = 'apps/talos/site/src/routes/NewPage.tsx';
  const untracked = 'apps/talos/site/src/routes/nested/Other.tsx';

  it('lists the staged and untracked files a pathspec glob matches, nested ones included', () => {
    const world = buildRepository([staged, untracked, 'apps/talos/site/src/main.tsx']);
    expect(listBranchAddedFiles(world, 'apps/*/site/src/routes/*')).toEqual([staged, untracked]);
  });

  it('matches nothing for a directory pathspec ending in a slash after a glob', () => {
    const world = buildRepository([staged]);
    expect(listBranchAddedFiles(world, 'apps/*/site/src/routes/')).toEqual([]);
  });

  it('leaves out a file main deleted or added after the branch started', () => {
    const world = buildRepository(['apps/talos/site/src/routes/OldPage.tsx']);
    const git = (...args: string[]) =>
      world.run('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args]);
    git('commit', '-q', '-m', 'old page');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    git('checkout', '-q', '-b', 'feature');
    git('checkout', '-q', '--detach', 'origin/main');
    git('rm', '-q', 'apps/talos/site/src/routes/OldPage.tsx');
    writeFileSync(join(world.projectDirectory, 'FromMainPage.tsx'), 'from main\n');
    git('add', 'FromMainPage.tsx');
    git('commit', '-q', '-m', 'main moves');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    git('checkout', '-q', 'feature');
    expect(listBranchAddedFiles(world, '*Page.tsx')).toEqual([]);
    git('merge', '-q', '--no-commit', '--no-ff', 'origin/main');
    expect(listBranchAddedFiles(world, '*Page.tsx')).toEqual([]);
  });
});
