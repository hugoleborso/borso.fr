import { describe, expect, it } from 'vitest';
import type { CommandResult, HookInput, HookWorld } from '../check.core.ts';
import { onePullRequestPerSession } from './one-pull-request-per-session.core.ts';

interface FakeWorld {
  readonly sessionId?: string;
  readonly openPullRequests?: CommandResult;
}

function createWorld({ sessionId, openPullRequests }: FakeWorld): {
  world: HookWorld;
  calls: string[][];
} {
  const calls: string[][] = [];
  const world: HookWorld = {
    projectDirectory: '/repository',
    readEnvironment: (name) => (name === 'CLAUDE_CODE_REMOTE_SESSION_ID' ? sessionId : undefined),
    readText: () => null,
    run: (command, args) => {
      calls.push([command, ...args]);
      return openPullRequests ?? { status: 0, stdout: '', stderr: '' };
    },
  };
  return { world, calls };
}

const SESSION_LINK = 'https://claude.ai/code/session_abc';

function createPullRequest(fields: Record<string, unknown>): HookInput {
  const body = typeof fields.body === 'string' ? fields.body : '';
  return {
    hook_event_name: 'PreToolUse',
    tool_name: 'mcp__github__create_pull_request',
    tool_input: {
      owner: 'hugoleborso',
      repo: 'borso.fr',
      ...fields,
      body: `${body}\n\n${SESSION_LINK}`,
    },
  };
}

function bash(command: string): HookInput {
  return { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command } };
}

const TWO_OPEN = { status: 0, stdout: '412\tclaude/hooks\n413\tclaude/other\n', stderr: '' };

// @FollowsBlueprint test-pure-unit
describe('onePullRequestPerSession', () => {
  it('answers Bash and the MCP create call, through the pull request parser', () => {
    expect(onePullRequestPerSession.tools?.test('mcp__github__create_pull_request')).toBe(true);
    expect(onePullRequestPerSession.tools?.test('Bash')).toBe(true);
  });

  it('lets every call that opens no pull request through without asking GitHub', () => {
    const { world, calls } = createWorld({ sessionId: 'abc', openPullRequests: TWO_OPEN });
    for (const command of [
      'gh api repos/o/r/pulls?state=open',
      'gh api repos/o/r/pulls/3/merge -X PUT',
      'git push',
    ]) {
      expect(onePullRequestPerSession.run(bash(command), world).kind).toBe('pass');
    }
    expect(calls).toEqual([]);
  });

  it('refuses a second REST create from a session that has one open, the form sessions use since the MCP server retired', () => {
    const { world, calls } = createWorld({ sessionId: 'abc', openPullRequests: TWO_OPEN });
    const command = `gh api repos/{owner}/{repo}/pulls -X POST -f head=h -f base=main -f 'body=x ${SESSION_LINK}'`;
    expect(onePullRequestPerSession.run(bash(command), world).kind).toBe('refuse');
    expect(calls[0]?.[2]).toBe('repos/{owner}/{repo}/pulls?state=open&per_page=100');
  });

  it('refuses a REST create stacked on another branch', () => {
    const { world } = createWorld({});
    const command = 'gh api repos/o/r/pulls -f head=h -f base=claude/a -f body=x';
    expect(onePullRequestPerSession.run(bash(command), world).kind).toBe('refuse');
  });

  it('leaves a body it cannot read to the body budget check, which refuses it', () => {
    const { world, calls } = createWorld({ sessionId: 'abc', openPullRequests: TWO_OPEN });
    const command = 'gh api repos/o/r/pulls -f head=h -f body="$(cat b.md)"';
    expect(onePullRequestPerSession.run(bash(command), world).kind).toBe('pass');
    expect(calls).toEqual([]);
  });

  it('reads a create without a body as an empty body, which names no session', () => {
    const { world } = createWorld({ sessionId: 'abc' });
    expect(onePullRequestPerSession.run(bash('gh api repos/o/r/pulls -f head=h'), world).kind).toBe(
      'refuse',
    );
  });

  it('refuses a stacked pull request, because a feature is one branch the operator reviews on one preview', () => {
    const { world } = createWorld({});
    expect(onePullRequestPerSession.run(createPullRequest({ base: 'claude/a' }), world)).toEqual({
      kind: 'refuse',
      rule: 'one-pull-request-per-session',
      summary: 'opened a pull request stacked on a branch other than main',
      lines: [
        '[one-pull-request] the base is `claude/a`, not `main`: this is a stacked pull request.',
        '[one-pull-request] A feature is one branch and one pull request. Push these commits to the branch of the open pull request, or base this one on `main`.',
      ],
    });
  });

  it('fails open without a session id', () => {
    const { world, calls } = createWorld({});
    expect(onePullRequestPerSession.run(createPullRequest({ base: 'main' }), world).kind).toBe(
      'pass',
    );
    expect(calls).toEqual([]);
  });

  it('reads the open pull requests whose body carries this session, with the cse_ prefix dropped', () => {
    const { world, calls } = createWorld({ sessionId: 'cse_abc' });
    expect(onePullRequestPerSession.run(createPullRequest({}), world).kind).toBe('pass');
    expect(calls).toEqual([
      [
        'gh',
        'api',
        'repos/hugoleborso/borso.fr/pulls?state=open&per_page=100',
        '--jq',
        '.[] | select((.body // "") | contains("session_abc")) | "\\(.number)\\t\\(.head.ref)"',
      ],
    ]);
  });

  it('refuses a body that does not name the session, as #426 to #429 did, so the next one could not find it', () => {
    const { world, calls } = createWorld({ sessionId: 'cse_abc', openPullRequests: TWO_OPEN });
    const input: HookInput = {
      hook_event_name: 'PreToolUse',
      tool_name: 'mcp__github__create_pull_request',
      tool_input: {
        owner: 'hugoleborso',
        repo: 'borso.fr',
        body: '_Generated by [Claude Code](https://claude.ai/code)_',
      },
    };
    expect(onePullRequestPerSession.run(input, world)).toEqual({
      kind: 'refuse',
      rule: 'one-pull-request-per-session',
      summary: 'opened a pull request whose body does not name its session',
      lines: [
        "[one-pull-request] the body does not carry `session_abc`, and that link is how this hook finds the session's open pull request.",
        "[one-pull-request] End the body with the attribution the session's reminder gives, the line that links this session.",
      ],
    });
    expect(calls).toEqual([]);
  });

  it('keeps a session id that has no cse_ prefix', () => {
    const { world, calls } = createWorld({ sessionId: 'abc' });
    onePullRequestPerSession.run(createPullRequest({}), world);
    expect(calls[0]?.[4]).toContain('contains("session_abc")');
  });

  it('refuses a second pull request from a session that has one open, naming each undeclared one', () => {
    const { world } = createWorld({ sessionId: 'abc', openPullRequests: TWO_OPEN });
    expect(
      onePullRequestPerSession.run(
        createPullRequest({ body: 'Independent of #413: other app.' }),
        world,
      ),
    ).toEqual({
      kind: 'refuse',
      rule: 'one-pull-request-per-session',
      summary: 'opened a second pull request while the session already had one open',
      lines: [
        '[one-pull-request] this session already has a pull request open:',
        '  #412 on `claude/hooks`',
        '[one-pull-request] Keep working in it: push the new commits to its branch and update its body. One preview, one merge.',
        '[one-pull-request] If the new work shares no file and no behaviour with it, say so in the new body as `Independent of #<number>: <reason>`.',
      ],
    });
  });

  it('names an open pull request whose line carries no branch', () => {
    const { world } = createWorld({
      sessionId: 'abc',
      openPullRequests: { status: 0, stdout: '412\n', stderr: '' },
    });
    const verdict = onePullRequestPerSession.run(createPullRequest({}), world);
    expect(verdict.kind === 'refuse' ? verdict.lines[1] : null).toBe('  #412 on ``');
  });

  it('lets the pull request through when each open one is declared independent', () => {
    const { world } = createWorld({ sessionId: 'abc', openPullRequests: TWO_OPEN });
    const body = 'Independent of #412: a. Independent of #413: b.';
    expect(onePullRequestPerSession.run(createPullRequest({ body }), world).kind).toBe('pass');
  });

  it('does not read #4120 as a declaration for #412', () => {
    const { world } = createWorld({
      sessionId: 'abc',
      openPullRequests: { status: 0, stdout: '412\tclaude/hooks\n', stderr: '' },
    });
    const body = 'Independent of #4120: a.';
    expect(onePullRequestPerSession.run(createPullRequest({ body }), world).kind).toBe('refuse');
  });

  it('does not read #412a as a declaration for #412', () => {
    const { world } = createWorld({
      sessionId: 'abc',
      openPullRequests: { status: 0, stdout: '412\tclaude/hooks\n', stderr: '' },
    });
    const body = 'Independent of #412a: a.';
    expect(onePullRequestPerSession.run(createPullRequest({ body }), world).kind).toBe('refuse');
  });

  it('fails open when GitHub does not answer', () => {
    const { world } = createWorld({
      sessionId: 'abc',
      openPullRequests: { status: 1, stdout: '412\tclaude/hooks\n', stderr: 'HTTP 403' },
    });
    expect(onePullRequestPerSession.run(createPullRequest({}), world).kind).toBe('pass');
  });
});
