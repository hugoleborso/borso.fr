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
        '[agent-runs-in-worktree] A subagent that can write runs in its own worktree, or it sees and stages the half-written files of every other agent. Add `isolation: "worktree"`, or `"remote"` for a remote agent. An agent that only reads goes as `subagent_type: "Explore"` without isolation, because a worktree starts on main.',
      ],
    });
  });

  it.each(['worktree', 'remote'])('lets a call with isolation %s through', (isolation) => {
    expect(agentRunsInWorktree.run(agentCall({ prompt: 'Fix.', isolation }), WORLD)).toBe(PASS);
  });

  it.each(['Explore', 'Plan', 'claude-code-guide', 'web-fetch'])(
    'lets a read-only %s call through without isolation',
    (subagentType) => {
      const call = agentCall({ prompt: 'Find it.', subagent_type: subagentType });
      expect(agentRunsInWorktree.run(call, WORLD)).toBe(PASS);
    },
  );

  it.each(['worktree', 'remote'])('refuses a read-only call with isolation %s', (isolation) => {
    const call = agentCall({ prompt: 'Find it.', subagent_type: 'Explore', isolation });
    expect(agentRunsInWorktree.run(call, WORLD)).toEqual({
      kind: 'refuse',
      rule: 'agent-runs-in-worktree',
      summary: 'a read-only agent call asks for isolation',
      lines: [
        '[agent-runs-in-worktree] An isolated agent starts on main, which a read-only one reads instead of this branch. Drop `isolation`.',
      ],
    });
  });
});
