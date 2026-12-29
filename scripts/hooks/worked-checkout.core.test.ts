import { describe, expect, it } from 'vitest';
import type { HookInput, HookWorld } from './check.core.ts';
import { listCheckoutsWorkedIn, readGitIn } from './worked-checkout.core.ts';

const ROOT_BY_FOLDER: Readonly<Record<string, string>> = {
  '/main': '/main',
  '/main/apps': '/main',
  '/clean': '/clean',
  '/clean/apps/a': '/clean',
};

function createWorld(): { world: HookWorld; calls: string[] } {
  const calls: string[] = [];
  const world: HookWorld = {
    projectDirectory: '/main',
    readEnvironment: () => undefined,
    readText: () => null,
    run: (command, args, input) => {
      const root = args.includes('--show-toplevel') ? ROOT_BY_FOLDER[args[1] ?? ''] : undefined;
      if (args.includes('--show-toplevel')) {
        return { status: root === undefined ? 128 : 0, stdout: `${root}\n`, stderr: '' };
      }
      calls.push([command, ...args, input].filter(Boolean).join(' '));
      return { status: 0, stdout: '', stderr: '' };
    },
  };
  return { world, calls };
}

const call = (toolInput?: Readonly<Record<string, unknown>>, cwd?: string): HookInput => ({
  hook_event_name: 'PostToolUse',
  tool_name: 'Bash',
  ...(toolInput === undefined ? {} : { tool_input: toolInput }),
  ...(cwd === undefined ? {} : { cwd }),
});

function listStatuses(input: HookInput): string[] {
  const { world, calls } = createWorld();
  for (const checkout of listCheckoutsWorkedIn(input, world)) checkout.run('git', ['status']);
  return calls;
}

// @FollowsBlueprint test-pure-unit
describe('listCheckoutsWorkedIn', () => {
  it.each([
    ['the folder it starts in', { command: 'ls' }, ['git status']],
    ['the folder it moves to', { command: 'cd /clean && ls' }, ['git -C /clean status']],
    ['a folder inside it', { command: 'cd /clean/apps/a && ls' }, ['git -C /clean status']],
    [
      'each folder it works in, once',
      { command: 'ls; cd /clean && ls; pwd' },
      ['git status', 'git -C /clean status'],
    ],
    [
      'the folder outside a subshell, once it is closed',
      { command: '(cd /clean && ls); ls' },
      ['git -C /clean status', 'git status'],
    ],
    ['the caller, from a folder outside git', { command: 'cd /tmp && ls' }, ['git status']],
    ['no folder, when it only moves', { command: 'cd /clean' }, []],
    [
      'the folder of the file it writes',
      { file_path: '/clean/apps/a/b.ts' },
      ['git -C /clean status'],
    ],
    [
      'a file named from the folder it starts in',
      { file_path: 'apps/b.ts' },
      ['git -C /main status'],
    ],
    ['the folder it starts in, without a command', undefined, ['git status']],
  ])('reads git in %s', (_place, toolInput, expected) => {
    expect(listStatuses(call(toolInput, '/main'))).toEqual(expected);
  });

  it('starts from the project when the call names no folder', () => {
    expect(listStatuses(call({ command: 'cd /main && ls' }))).toEqual(['git status']);
  });
});

describe('readGitIn', () => {
  it('moves git alone, and hands its input on', () => {
    const { world, calls } = createWorld();
    const checkout = readGitIn('/clean', call({}, '/main'), world);
    checkout.run('tee', ['a'], 'text');
    checkout.run('git', ['apply'], 'patch');
    expect(calls).toEqual(['tee a text', 'git -C /clean apply patch']);
  });
});
