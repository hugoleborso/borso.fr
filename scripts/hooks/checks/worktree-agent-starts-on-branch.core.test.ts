import { describe, expect, it } from 'vitest';
import { type CommandResult, type HookInput, type HookWorld, PASS } from '../check.core.ts';
import {
  describeBase,
  worktreeAgentStartsOnBranch,
} from './worktree-agent-starts-on-branch.core.ts';

const COMMIT = '7c036f5c6a1b2c3d4e5f60718293a4b5c6d7e8f9';

const FAILED: CommandResult = { status: 1, stdout: '', stderr: '' };

function worldOn(branch: CommandResult, commit = `${COMMIT}\n`): HookWorld {
  const answers = new Map<string, CommandResult>([
    ['git -C /repo symbolic-ref --short -q HEAD', branch],
    ['git -C /repo rev-parse HEAD', { status: 0, stdout: commit, stderr: '' }],
  ]);
  return {
    projectDirectory: '/repo',
    readEnvironment: () => undefined,
    readText: () => null,
    run: (command, args) => answers.get([command, ...args].join(' ')) ?? FAILED,
  };
}

const ON_FEATURE = worldOn({ status: 0, stdout: 'claude/feature\n', stderr: '' });

function agentCall(toolInput: HookInput['tool_input']): HookInput {
  return { hook_event_name: 'PreToolUse', tool_name: 'Agent', tool_input: toolInput };
}

// @FollowsBlueprint test-pure-unit
describe('worktreeAgentStartsOnBranch', () => {
  it('fires on the Agent and Task tools only', () => {
    expect(worktreeAgentStartsOnBranch.tools?.test('Agent')).toBe(true);
    expect(worktreeAgentStartsOnBranch.tools?.test('Task')).toBe(true);
    expect(worktreeAgentStartsOnBranch.tools?.test('TaskList')).toBe(false);
  });

  it("appends the session's commit to a worktree brief and keeps the other fields", () => {
    const verdict = worktreeAgentStartsOnBranch.run(
      agentCall({ prompt: 'Restore the rules.', isolation: 'worktree', description: 'restore' }),
      ON_FEATURE,
    );

    expect(verdict).toEqual({
      kind: 'rewrite',
      updatedInput: {
        prompt: `Restore the rules.\n${describeBase('claude/feature', COMMIT)}`,
        isolation: 'worktree',
        description: 'restore',
      },
      text: `[worktree-agent-starts-on-branch] The brief now tells the agent to reset its worktree onto ${COMMIT}.`,
    });
  });

  it('leaves a brief alone without worktree isolation, or with the commit already in it', () => {
    expect(worktreeAgentStartsOnBranch.run(agentCall({ prompt: 'Read.' }), ON_FEATURE)).toBe(PASS);
    expect(
      worktreeAgentStartsOnBranch.run(
        agentCall({ prompt: `Reset onto ${COMMIT}.`, isolation: 'worktree' }),
        ON_FEATURE,
      ),
    ).toBe(PASS);
    expect(worktreeAgentStartsOnBranch.run(agentCall({ isolation: 'worktree' }), ON_FEATURE)).toBe(
      PASS,
    );
  });

  it('tells the agent to reset onto the commit of the branch it names', () => {
    expect(describeBase('claude/feature', COMMIT)).toBe(
      `\nYour worktree starts on main, not on this session's branch claude/feature. Before you read or change anything, run \`git reset --hard ${COMMIT}\` in it. You then read the branch's files, and \`scripts/kaizen.sh log\` writes to your worktree's own branch.`,
    );
  });

  it('leaves a call with no input, or a session whose commit cannot be read, alone', () => {
    expect(
      worktreeAgentStartsOnBranch.run(
        { hook_event_name: 'PreToolUse', tool_name: 'Agent' },
        ON_FEATURE,
      ),
    ).toBe(PASS);
    const noCommit = worldOn({ status: 0, stdout: 'claude/feature\n', stderr: '' }, '');
    expect(
      worktreeAgentStartsOnBranch.run(
        agentCall({ prompt: 'Read.', isolation: 'worktree' }),
        noCommit,
      ),
    ).toBe(PASS);
  });

  it('leaves a brief alone when the session is on main or on no branch', () => {
    const onMain = worldOn({ status: 0, stdout: 'main\n', stderr: '' });
    const detached = worldOn({ status: 1, stdout: '', stderr: '' });
    const brief = agentCall({ prompt: 'Restore.', isolation: 'worktree' });

    expect(worktreeAgentStartsOnBranch.run(brief, onMain)).toBe(PASS);
    expect(worktreeAgentStartsOnBranch.run(brief, detached)).toBe(PASS);
  });
});
