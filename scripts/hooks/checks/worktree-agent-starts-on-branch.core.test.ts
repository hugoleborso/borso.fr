import { describe, expect, it } from 'vitest';
import { type CommandResult, type HookInput, type HookWorld, PASS } from '../check.core.ts';
import {
  describeBase,
  GUARD_RULE,
  worktreeAgentStartsOnBranch,
} from './worktree-agent-starts-on-branch.core.ts';

const FAILED: CommandResult = { status: 1, stdout: '', stderr: '' };

const TAG = '[worktree-agent-starts-on-branch]';

const PREAMBLE = [
  `${TAG} A worktree agent starts on origin/main, and Claude Code refuses an Agent call whose input a hook changed. So append each line below to the prompt verbatim, without this tag:`,
];

function worldOn(branch: CommandResult): HookWorld {
  const answers = new Map<string, CommandResult>([
    ['git -C /repo symbolic-ref --short -q HEAD', branch],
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

  it("refuses a worktree brief without the session's branch and the guard rule, giving both lines", () => {
    const verdict = worktreeAgentStartsOnBranch.run(
      agentCall({ prompt: 'Restore the rules.', isolation: 'worktree' }),
      ON_FEATURE,
    );

    expect(verdict).toEqual({
      kind: 'refuse',
      rule: 'worktree-agent-starts-on-branch',
      summary: 'a worktree brief lacks its base branch or the guard rule',
      lines: [...PREAMBLE, `${TAG} ${describeBase('claude/feature')}`, `${TAG} ${GUARD_RULE}`],
    });
  });

  it('passes a brief without worktree isolation, or with the branch and the rule already in it', () => {
    expect(worktreeAgentStartsOnBranch.run(agentCall({ prompt: 'Read.' }), ON_FEATURE)).toBe(PASS);
    expect(
      worktreeAgentStartsOnBranch.run(
        agentCall({ prompt: 'Read.', subagent_type: 'technical-validator', isolation: 'remote' }),
        ON_FEATURE,
      ),
    ).toBe(PASS);
    expect(
      worktreeAgentStartsOnBranch.run(
        agentCall({
          prompt: `Read.\n${describeBase('claude/feature')}\n${GUARD_RULE}`,
          isolation: 'worktree',
        }),
        ON_FEATURE,
      ),
    ).toBe(PASS);
    expect(worktreeAgentStartsOnBranch.run(agentCall({ isolation: 'worktree' }), ON_FEATURE)).toBe(
      PASS,
    );
  });

  it('refuses a brief that names the branch without the reset line', () => {
    const verdict = worktreeAgentStartsOnBranch.run(
      agentCall({ prompt: `Compare with claude/feature.\n${GUARD_RULE}`, isolation: 'worktree' }),
      ON_FEATURE,
    );

    expect(verdict).toMatchObject({
      lines: [...PREAMBLE, `${TAG} ${describeBase('claude/feature')}`],
    });
  });

  it('tells the agent to reset onto the branch it names, which stays valid after a new commit', () => {
    expect(describeBase('claude/feature')).toBe(
      `Your worktree starts on main, not on this session's branch claude/feature. Before you read or change anything, run \`git reset --hard claude/feature\` in it. You then read the branch's files, and \`scripts/kaizen.sh log\` writes to that branch's log in the main checkout.`,
    );
  });

  it('passes a call with no input', () => {
    expect(
      worktreeAgentStartsOnBranch.run(
        { hook_event_name: 'PreToolUse', tool_name: 'Agent' },
        ON_FEATURE,
      ),
    ).toBe(PASS);
  });

  it('asks only for the guard rule when the session is on main or on no branch', () => {
    const onMain = worldOn({ status: 0, stdout: 'main\n', stderr: '' });
    const detached = worldOn({ status: 1, stdout: '', stderr: '' });
    const brief = agentCall({ prompt: 'Restore.', isolation: 'worktree' });
    const guardOnly = [...PREAMBLE, `${TAG} ${GUARD_RULE}`];

    expect(worktreeAgentStartsOnBranch.run(brief, onMain)).toMatchObject({ lines: guardOnly });
    expect(worktreeAgentStartsOnBranch.run(brief, detached)).toMatchObject({ lines: guardOnly });
  });
});
