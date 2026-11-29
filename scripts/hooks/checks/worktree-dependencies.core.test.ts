import { describe, expect, it } from 'vitest';
import type { CommandResult, HookInput, HookWorld } from '../check.core.ts';
import { worktreeDependencies } from './worktree-dependencies.core.ts';

const SILENT: CommandResult = { status: 0, stdout: '', stderr: '' };

function createWorld(result: CommandResult): { world: HookWorld; calls: string[][] } {
  const calls: string[][] = [];
  const world: HookWorld = {
    projectDirectory: '/repository',
    readEnvironment: () => undefined,
    readText: () => null,
    run: (command, args) => {
      calls.push([command, ...args]);
      return result;
    },
  };
  return { world, calls };
}

function bashIn(cwd: string | undefined): HookInput {
  return {
    hook_event_name: 'PreToolUse',
    tool_name: 'Bash',
    tool_input: {},
    ...(cwd === undefined ? {} : { cwd }),
  };
}

// @FollowsBlueprint test-pure-unit
describe('worktreeDependencies', () => {
  it('fires only on Bash', () => {
    expect(worktreeDependencies.tools?.test('Bash')).toBe(true);
    expect(worktreeDependencies.tools?.test('Edit')).toBe(false);
  });

  it('installs the workspace at the root of the agent worktree the command runs in', () => {
    const { world, calls } = createWorld(SILENT);
    const verdict = worktreeDependencies.run(
      bashIn('/repository/.claude/worktrees/agent-a1/apps/pragma'),
      world,
    );
    expect(verdict).toEqual({ kind: 'pass' });
    expect(calls).toEqual([
      ['bash', '/repository/.claude/worktrees/agent-a1/scripts/ensure-installed.sh', 'worktree'],
    ]);
  });

  it('reads the worktree root itself as the worktree', () => {
    const { world, calls } = createWorld(SILENT);
    worktreeDependencies.run(bashIn('/repository/.claude/worktrees/agent-a1'), world);
    expect(calls[0]?.[1]).toBe(
      '/repository/.claude/worktrees/agent-a1/scripts/ensure-installed.sh',
    );
  });

  it('leaves the shared checkout and a missing cwd alone', () => {
    const { world, calls } = createWorld(SILENT);
    expect(worktreeDependencies.run(bashIn('/repository/apps/pragma'), world).kind).toBe('pass');
    expect(worktreeDependencies.run(bashIn(undefined), world).kind).toBe('pass');
    expect(calls).toEqual([]);
  });

  it('tells the agent what the install printed, success or failure', () => {
    const { world } = createWorld({ status: 1, stdout: 'out\n', stderr: 'err\n' });
    expect(worktreeDependencies.run(bashIn('/r/.claude/worktrees/w'), world)).toEqual({
      kind: 'context',
      text: 'out\nerr\n',
    });
  });
});
