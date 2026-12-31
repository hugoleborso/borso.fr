import { describe, expect, it } from 'vitest';
import { type CommandResult, type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { worktreeAgentStartsOnBranch } from './worktree-agent-starts-on-branch.core.ts';

const FAILED: CommandResult = { status: 1, stdout: '', stderr: '' };
const TAG = '[worktree-agent-starts-on-branch]';

const LAST_COMMIT = 'fb37c15bb3701cf17b1356bcbf095ff8b620729a';
const COMMITS = {
  HEAD: LAST_COMMIT,
  'claude/feature': LAST_COMMIT,
  [LAST_COMMIT]: LAST_COMMIT,
  fb37c15bb: LAST_COMMIT,
  'claude/other': '58dec01fc0000000000000000000000000000000',
};

function worldWith(
  status: string,
  { directory = '/repo', files = {} }: { directory?: string; files?: Record<string, string> } = {},
): HookWorld {
  const answers = new Map([
    [`git -C ${directory} status --porcelain`, status],
    ...Object.entries(COMMITS).map(([name, commit]): [string, string] => [
      `git -C ${directory} rev-parse --verify -q ${name}^{commit}`,
      `${commit}\n`,
    ]),
  ]);
  return {
    projectDirectory: '/repo',
    readEnvironment: () => undefined,
    readText: (path) => files[path] ?? null,
    run: (command, args) => {
      const stdout = answers.get([command, ...args].join(' '));
      return stdout === undefined ? FAILED : { status: 0, stdout, stderr: '' };
    },
  };
}

function worldWithLocalBase(baseRef: string): HookWorld {
  const settings = JSON.stringify({ worktree: { baseRef } });
  return worldWith('', { files: { '/repo/.claude/settings.local.json': settings } });
}

function agentCall(toolInput?: HookInput['tool_input']): HookInput {
  return { hook_event_name: 'PreToolUse', tool_name: 'Agent', tool_input: toolInput };
}

// @FollowsBlueprint test-pure-unit
describe('worktreeAgentStartsOnBranch', () => {
  it('fires on the tools that send agents only', () => {
    expect(worktreeAgentStartsOnBranch.tools?.test('Agent')).toBe(true);
    expect(worktreeAgentStartsOnBranch.tools?.test('Task')).toBe(true);
    expect(worktreeAgentStartsOnBranch.tools?.test('Workflow')).toBe(true);
    expect(worktreeAgentStartsOnBranch.tools?.test('TaskList')).toBe(false);
  });

  it.each([
    ['without isolation', { prompt: 'Read.' }],
    ['isolated on another machine', { prompt: 'Read.', isolation: 'remote' }],
    ['without a prompt', { isolation: 'worktree' }],
    ['without an input', undefined],
  ])('passes a call %s, whatever this checkout holds', (_shape, toolInput) => {
    expect(worktreeAgentStartsOnBranch.run(agentCall(toolInput), worldWith(' M a.ts\n'))).toBe(
      PASS,
    );
  });

  it('passes an isolated call with nothing uncommitted', () => {
    const call = agentCall({ prompt: 'Read.', isolation: 'worktree' });

    expect(worktreeAgentStartsOnBranch.run(call, worldWith(''))).toBe(PASS);
  });

  it.each(['visual-validator', 'general-purpose'])(
    'refuses a %s while the checkout holds a change its worktree would not see',
    (agentType) => {
      const dirty = worldWith(
        ' M docs/features/app/slug/spec/spec.md\n?? a.ts\n M docs/kaizen/claude/feature.md\n',
      );
      const call = agentCall({
        prompt: 'Build.',
        isolation: 'worktree',
        subagent_type: agentType,
      });

      expect(worktreeAgentStartsOnBranch.run(call, dirty)).toEqual({
        kind: 'refuse',
        rule: 'worktree-agent-starts-on-branch',
        summary: 'a worktree agent would start without uncommitted changes',
        lines: [
          `${TAG} The agent's worktree opens on this session's last commit and cannot see these changes. Commit them first:`,
          `${TAG}  M docs/features/app/slug/spec/spec.md`,
          `${TAG} ?? a.ts`,
        ],
      });
    },
  );

  it('lets the friction log stay uncommitted, since agents append to it from their worktrees', () => {
    const logOnly = worldWith(' M docs/kaizen/claude/feature.md\n');
    const call = agentCall({ prompt: 'Read.', isolation: 'worktree' });

    expect(worktreeAgentStartsOnBranch.run(call, logOnly)).toBe(PASS);
  });

  it('passes a brief that names another commit, whatever this checkout holds', () => {
    const prompt = 'Run `git reset --hard claude/other`.';
    const call = agentCall({ prompt, isolation: 'worktree' });

    expect(worktreeAgentStartsOnBranch.run(call, worldWith(' M a.ts\n'))).toBe(PASS);
  });

  it('refuses over a reset that names no commit', () => {
    const prompt = 'Run `git reset --hard `.';
    const call = agentCall({ prompt, isolation: 'worktree' });

    expect(worktreeAgentStartsOnBranch.run(call, worldWith(' M a.ts\n')).kind).toBe('refuse');
  });

  it.each(['claude/feature', LAST_COMMIT, 'fb37c15bb', 'HEAD'])(
    "refuses over a reset onto %s, the session's last commit, which lacks the change",
    (target) => {
      const prompt = `Run \`git reset --hard ${target}\`.`;
      const call = agentCall({ prompt, isolation: 'worktree' });

      expect(worktreeAgentStartsOnBranch.run(call, worldWith(' M a.ts\n')).kind).toBe('refuse');
    },
  );

  it('passes a reset onto a commit this checkout does not hold', () => {
    const prompt = 'Run `git reset --hard claude/unknown`.';
    const call = agentCall({ prompt, isolation: 'worktree' });

    expect(worktreeAgentStartsOnBranch.run(call, worldWith(' M a.ts\n'))).toBe(PASS);
  });

  it('refuses an uncommitted friction log the brief asks the agent to read', () => {
    const prompt = 'Sweep docs/kaizen/claude/feature.md.';
    const call = agentCall({ prompt, isolation: 'worktree' });
    const logs = worldWith(' M docs/kaizen/claude/feature.md\n M docs/kaizen/claude/other.md\n');

    expect(worktreeAgentStartsOnBranch.run(call, logs)).toMatchObject({
      lines: [expect.any(String), `${TAG}  M docs/kaizen/claude/feature.md`],
    });
  });

  it('reads the changes of the worktree the session entered', () => {
    const call = { ...agentCall({ prompt: 'Read.', isolation: 'worktree' }), cwd: '/entered' };

    expect(
      worktreeAgentStartsOnBranch.run(call, worldWith(' M a.ts\n', { directory: '/entered' })).kind,
    ).toBe('refuse');
  });

  const SENDS = `await agent('Build.', { isolation: 'worktree' });`;
  const RESETS = `agent(\`Run \\\`git reset --hard \${commit}\\\`.\`, { isolation: "worktree" });`;
  const FILES = {
    '/repo/.claude/workflows/build.js': SENDS,
    '/repo/.claude/workflows/loop.js': `await workflow('loop'); await workflow('read');`,
    '/repo/.claude/workflows/read.js': `await agent('Read.');`,
    '/repo/.claude/agents/restorer.md': '---\nname: restorer\nisolation: worktree\n---\nRestore.\n',
    '/repo/.claude/agents/reader.md':
      '---\nname: reader\n---\nUnder snapshot isolation: worktree.\n',
    '/run/build.js': SENDS,
  };

  it.each([
    ['typed in the call', { script: SENDS }],
    ['saved under its name', { name: 'build' }],
    ['saved at a path', { scriptPath: '/run/build.js' }],
    ['that resets its agents onto a commit it computes', { script: RESETS }],
    ['whose agent file asks for a worktree', { script: `agent('x', { agentType: 'restorer' })` }],
    ['that calls another one', { script: `await workflow("build")` }],
  ])('refuses a workflow %s over uncommitted changes', (_shape, toolInput) => {
    const call = { ...agentCall(toolInput), tool_name: 'Workflow' };

    expect(
      worktreeAgentStartsOnBranch.run(call, worldWith(' M a.ts\n', { files: FILES })),
    ).toMatchObject({ kind: 'refuse', lines: [expect.any(String), `${TAG}  M a.ts`] });
    expect(worktreeAgentStartsOnBranch.run(call, worldWith('', { files: FILES }))).toBe(PASS);
  });

  it.each([
    ['isolates no agent', { script: `await agent('Read.', { agentType: 'reader' });` }],
    ['calls itself and one that only reads', { name: 'loop' }],
    ['is not found', { name: 'gone' }],
    ['has no input', undefined],
  ])('passes a workflow that %s', (_shape, toolInput) => {
    const call = { ...agentCall(toolInput), tool_name: 'Workflow' };

    expect(worktreeAgentStartsOnBranch.run(call, worldWith(' M a.ts\n', { files: FILES }))).toBe(
      PASS,
    );
  });

  it('refuses an uncommitted friction log the arguments of a workflow name', () => {
    const toolInput = { name: 'build', args: { source: 'docs/kaizen/claude/feature.md' } };
    const call = { ...agentCall(toolInput), tool_name: 'Workflow' };
    const logs = worldWith(' M docs/kaizen/claude/feature.md\n', { files: FILES });

    expect(worktreeAgentStartsOnBranch.run(call, logs).kind).toBe('refuse');
  });

  it('refuses while the local settings open worktrees on main', () => {
    const call = agentCall({ prompt: 'Read.', isolation: 'worktree' });

    expect(worktreeAgentStartsOnBranch.run(call, worldWithLocalBase('fresh'))).toEqual({
      kind: 'refuse',
      rule: 'worktree-agent-starts-on-branch',
      summary: 'local settings open worktrees on origin/main',
      lines: [
        `${TAG} .claude/settings.local.json sets worktree.baseRef to "fresh", which wins over .claude/settings.json and opens the agent's worktree on origin/main. Remove that key.`,
      ],
    });
    expect(worktreeAgentStartsOnBranch.run(call, worldWithLocalBase('head'))).toBe(PASS);
  });
});
