import { describe, expect, it } from 'vitest';
import { type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { agentRunsInWorktree } from './agent-runs-in-worktree.core.ts';

const WORLD: HookWorld = {
  projectDirectory: '/repository',
  readEnvironment: () => undefined,
  readText: () => null,
  run: () => ({ status: 0, stdout: '', stderr: '' }),
};

function agentCall(toolInput?: HookInput['tool_input']): HookInput {
  return { hook_event_name: 'PreToolUse', tool_name: 'Agent', tool_input: toolInput };
}

// @FollowsBlueprint test-pure-unit
describe('agentRunsInWorktree', () => {
  it('answers Agent and Task calls only', () => {
    expect(agentRunsInWorktree.tools?.test('Agent')).toBe(true);
    expect(agentRunsInWorktree.tools?.test('Task')).toBe(true);
    expect(agentRunsInWorktree.tools?.test('TaskList')).toBe(false);
    expect(agentRunsInWorktree.tools?.test('Bash')).toBe(false);
  });

  it.each([
    ['no isolation', { prompt: 'Fix the tests.' }],
    ['another isolation', { prompt: 'Fix the tests.', isolation: 'none' }],
    ['no input', undefined],
  ])('refuses a call with %s', (_shape, toolInput) => {
    expect(agentRunsInWorktree.run(agentCall(toolInput), WORLD)).toEqual({
      kind: 'refuse',
      rule: 'agent-runs-in-worktree',
      summary: 'a subagent call has no worktree isolation',
      lines: [
        '[agent-runs-in-worktree] Every subagent runs in its own git worktree, as CLAUDE.md says.',
        '[agent-runs-in-worktree] An agent in the shared checkout sees and stages the half-written files of every other agent.',
        '[agent-runs-in-worktree] Add `isolation: "worktree"` to this call, or `isolation: "remote"` for a remote agent.',
      ],
    });
  });

  it.each(['worktree', 'remote'])('lets a call with isolation %s through', (isolation) => {
    expect(agentRunsInWorktree.run(agentCall({ prompt: 'Fix.', isolation }), WORLD)).toBe(PASS);
  });
});
