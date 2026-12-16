import { describe, expect, it } from 'vitest';
import { type CommandResult, type HookInput, type HookWorld, PASS } from '../check.core.ts';
import {
  describeBase,
  GUARD_RULE,
  worktreeAgentStartsOnBranch,
} from './worktree-agent-starts-on-branch.core.ts';

const COMMIT = '7c036f5c6a1b2c3d4e5f60718293a4b5c6d7e8f9';

const FAILED: CommandResult = { status: 1, stdout: '', stderr: '' };

const TAG = '[worktree-agent-starts-on-branch]';

const PREAMBLE = [
  `${TAG} A worktree agent starts on origin/main, and Claude Code refuses an Agent call whose input a hook changed.`,
  `${TAG} So the brief carries these lines itself. Append each one to the prompt verbatim, without this tag:`,
];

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

  it("refuses a worktree brief without the session's commit and the guard rule, giving both lines", () => {
    const verdict = worktreeAgentStartsOnBranch.run(
      agentCall({ prompt: 'Restore the rules.', isolation: 'worktree' }),
      ON_FEATURE,
    );

    expect(verdict).toEqual({
      kind: 'refuse',
      rule: 'worktree-agent-starts-on-branch',
      summary: 'a worktree brief lacks its base commit or the guard rule',
      lines: [
        ...PREAMBLE,
        `${TAG} ${describeBase('claude/feature', COMMIT)}`,
        `${TAG} ${GUARD_RULE}`,
      ],
    });
  });

  it('passes a brief without worktree isolation, or with the commit and the rule already in it', () => {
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
          prompt: `Read.\n${describeBase('claude/feature', COMMIT)}\n${GUARD_RULE}`,
          isolation: 'worktree',
        }),
        ON_FEATURE,
      ),
    ).toBe(PASS);
    expect(worktreeAgentStartsOnBranch.run(agentCall({ isolation: 'worktree' }), ON_FEATURE)).toBe(
      PASS,
    );
  });

  it('refuses a brief that names the commit without the reset line', () => {
    const verdict = worktreeAgentStartsOnBranch.run(
      agentCall({ prompt: `Compare with ${COMMIT}.\n${GUARD_RULE}`, isolation: 'worktree' }),
      ON_FEATURE,
    );

    expect(verdict).toMatchObject({
      lines: [...PREAMBLE, `${TAG} ${describeBase('claude/feature', COMMIT)}`],
    });
  });

  it('tells the agent to reset onto the commit of the branch it names', () => {
    expect(describeBase('claude/feature', COMMIT)).toBe(
      `Your worktree starts on main, not on this session's branch claude/feature. Before you read or change anything, run \`git reset --hard ${COMMIT}\` in it. You then read the branch's files, and \`scripts/kaizen.sh log\` writes to that branch's log in the main checkout.`,
    );
  });

  it('passes a call with no input, or a brief with the rule when the commit cannot be read', () => {
    expect(
      worktreeAgentStartsOnBranch.run(
        { hook_event_name: 'PreToolUse', tool_name: 'Agent' },
        ON_FEATURE,
      ),
    ).toBe(PASS);
    const noCommit = worldOn({ status: 0, stdout: 'claude/feature\n', stderr: '' }, '');
    expect(
      worktreeAgentStartsOnBranch.run(
        agentCall({ prompt: `Read.\n${GUARD_RULE}`, isolation: 'worktree' }),
        noCommit,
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
