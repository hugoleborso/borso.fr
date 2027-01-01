// @FollowsBlueprint utils-pure-module
import { posix } from 'node:path';
import { type HookInput, type HookWorld, readGitPath } from './check.core.ts';
import { listShellCalls } from './shell-command.core.ts';

export function selectStartDirectory(input: Pick<HookInput, 'cwd'>, world: HookWorld): string {
  return input.cwd ?? world.projectDirectory;
}

function listFoldersWorkedIn(input: HookInput, start: string): string[] {
  const command = input.tool_input?.['command'];
  const file = input.tool_input?.['file_path'];
  if (typeof file === 'string') return [posix.dirname(posix.resolve(start, file))];
  if (typeof command !== 'string') return [start];
  const calls = listShellCalls(command, start).filter(({ name }) => name !== 'cd');
  return [...new Set(calls.map(({ directory }) => directory))];
}

export function readGitIn(directory: string, input: HookInput, world: HookWorld): HookWorld {
  if (directory === selectStartDirectory(input, world)) return world;
  const root = readGitPath(world, directory, '--show-toplevel');
  if (root === '') return world;
  return {
    ...world,
    run: (command, args, text) =>
      world.run(command, command === 'git' ? ['-C', root, ...args] : args, text),
  };
}

export function listCheckoutsWorkedIn(input: HookInput, world: HookWorld): HookWorld[] {
  return listFoldersWorkedIn(input, selectStartDirectory(input, world)).map((directory) =>
    readGitIn(directory, input, world),
  );
}
