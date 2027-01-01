import { describe, expect, it } from 'vitest';
import { type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { checkFeatureRecords } from '../../pr/feature-records.core.ts';
import { apiChangeNeedsValidation } from './api-change-needs-validation.core.ts';

const ROUTE = 'apps/pragma/api/src/a.ts';
const REVIEWED = '8716148f3ca9ad8e380a58159610528bafb7b409';

function listRecords(app: string): string[] {
  const folder = `docs/features/${app}/sign-up`;
  return [`${folder}/spec/spec.md`, `${folder}/validation/technical-validation-1.md`];
}

function buildWorld(
  changed: readonly string[],
  isHeadOnOrigin = true,
): HookWorld & { readonly calls: string[][] } {
  const calls: string[][] = [];
  return {
    calls,
    projectDirectory: '/repository',
    readEnvironment: () => undefined,
    readText: () => null,
    run: (command, args) => {
      calls.push([command, ...args]);
      if (args[0] === 'rev-parse')
        return { status: isHeadOnOrigin ? 0 : 1, stdout: '', stderr: '' };
      if (args[0] === 'merge-base') return { status: 0, stdout: 'base\n', stderr: '' };
      if (args[0] === 'show') {
        const isReport = String(args[1]).includes('technical-validation');
        return {
          status: isReport ? 0 : 128,
          stdout: isReport ? `- Reviewed: ${REVIEWED}\n` : '',
          stderr: '',
        };
      }
      return { status: 0, stdout: changed.map((path) => `M\t${path}\n`).join(''), stderr: '' };
    },
  };
}

function buildPullRequestInput(head: unknown): HookInput {
  return {
    hook_event_name: 'PreToolUse',
    tool_name: 'mcp__github__create_pull_request',
    tool_input: { head, title: 't', body: 'b' },
  };
}

function buildBashInput(command: unknown): HookInput {
  return { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command } };
}

// @FollowsBlueprint test-pure-unit
describe('apiChangeNeedsValidation', () => {
  it('answers Bash and the MCP create call, through the pull request parser', () => {
    expect(apiChangeNeedsValidation.tools?.test('Bash')).toBe(true);
    expect(apiChangeNeedsValidation.tools?.test('mcp__github__create_pull_request')).toBe(true);
  });

  it('refuses with the lines CI prints, as PR #274 opened', () => {
    const verdict = apiChangeNeedsValidation.run(
      buildPullRequestInput('topic'),
      buildWorld([ROUTE]),
    );

    expect(verdict).toEqual({
      kind: 'refuse',
      rule: 'feature-records',
      summary: 'opened a pull request without the records each app it changes needs',
      lines: [
        ...checkFeatureRecords('origin/main', 'origin/topic', (args) =>
          buildWorld([ROUTE]).run('git', args),
        ),
        '[feature-records] Commit them, then open the pull request. Each change to the code after a review asks for another one, so run it on finished work. If the work needs its preview first, ask the operator.',
      ],
    });
  });

  it('refuses a second app covered by the first one alone, as PR #546 opened', () => {
    const world = buildWorld([ROUTE, 'apps/talos/api/src/a.ts', ...listRecords('talos')]);

    expect(apiChangeNeedsValidation.run(buildPullRequestInput('topic'), world)).toMatchObject({
      kind: 'refuse',
      lines: expect.arrayContaining([expect.stringContaining('apps/pragma changes 1 API file')]),
    });
  });

  it('refuses code changed after its review, where CI lets it through', () => {
    const base = buildWorld([ROUTE, ...listRecords('pragma')]);
    const world: HookWorld = {
      ...base,
      run: (command, args) =>
        args[0] === 'show' && String(args[1]).endsWith(ROUTE)
          ? { status: 0, stdout: `export const a = '${String(args[1])}';`, stderr: '' }
          : base.run(command, args),
    };
    const runGit = (args: readonly string[]) => world.run('git', args);

    expect(apiChangeNeedsValidation.run(buildPullRequestInput('topic'), world)).toMatchObject({
      kind: 'refuse',
      lines: expect.arrayContaining([expect.stringContaining('a review of the last changes.')]),
    });
    expect(checkFeatureRecords('origin/main', 'origin/topic', runGit)).toEqual([]);
  });

  it('reads a named head from origin, because the shared checkout HEAD can be anyone', () => {
    const world = buildWorld([]);

    apiChangeNeedsValidation.run(buildPullRequestInput('topic'), world);

    expect(world.calls).toEqual([
      ['git', 'fetch', '-q', 'origin', 'main', 'topic'],
      ['git', 'rev-parse', '-q', '--verify', 'origin/topic'],
      ['git', 'merge-base', '--end-of-options', 'origin/main', 'origin/topic'],
      ['git', 'diff', '--name-status', '--no-renames', 'base', 'origin/topic'],
    ]);
  });

  it('falls back to HEAD when the named head is not on origin', () => {
    const world = buildWorld([], false);

    apiChangeNeedsValidation.run(buildPullRequestInput('topic'), world);

    expect(world.calls.at(-1)).toEqual([
      'git',
      'diff',
      '--name-status',
      '--no-renames',
      'base',
      'HEAD',
    ]);
  });

  it.each([
    ['the records of its app', [ROUTE, ...listRecords('pragma')]],
    ['no app code', ['apps/pragma/site/README.md']],
  ])('passes a branch with %s', (_shape, changed) => {
    expect(apiChangeNeedsValidation.run(buildPullRequestInput('topic'), buildWorld(changed))).toBe(
      PASS,
    );
  });

  it('reads the --head of a Bash gh pr create', () => {
    const world = buildWorld([ROUTE]);
    const command = 'git push && gh pr create --head topic --body-file b.md';

    expect(apiChangeNeedsValidation.run(buildBashInput(command), world).kind).toBe('refuse');
    expect(world.calls[0]).toEqual(['git', 'fetch', '-q', 'origin', 'main', 'topic']);
  });

  it('reads the head of a REST create, the form sessions use since the MCP server retired', () => {
    const world = buildWorld([ROUTE]);
    const command =
      'gh api repos/{owner}/{repo}/pulls -X POST -f head=topic -f base=main -f body=b';

    expect(apiChangeNeedsValidation.run(buildBashInput(command), world).kind).toBe('refuse');
    expect(world.calls[0]).toEqual(['git', 'fetch', '-q', 'origin', 'main', 'topic']);
  });

  it('reads the records of the checkout the command moves to', () => {
    const world = buildWorld([]);
    const checkout: HookWorld = {
      ...world,
      run: (command, args) =>
        args.includes('--show-toplevel')
          ? { status: 0, stdout: '/worktree\n', stderr: '' }
          : world.run(command, args),
    };

    apiChangeNeedsValidation.run(buildBashInput('cd /worktree && gh pr create --fill'), checkout);

    expect(world.calls.map((call) => call.slice(0, 3))).toContainEqual(['git', '-C', '/worktree']);
    expect(world.calls.every((call) => call[1] === '-C')).toBe(true);
  });

  it('compares HEAD without fetching when gh pr create names no head', () => {
    const world = buildWorld([]);

    expect(apiChangeNeedsValidation.run(buildBashInput('gh pr create --fill\n'), world)).toBe(PASS);
    expect(world.calls).toEqual([
      ['git', 'merge-base', '--end-of-options', 'origin/main', 'HEAD'],
      ['git', 'diff', '--name-status', '--no-renames', 'base', 'HEAD'],
    ]);
  });

  it.each([
    ['no command and no head', undefined],
    ['another command', 'gh pr view 3'],
    ['a heredoc body naming it', "cat > notes.md <<'EOF'\ngh pr create --head topic\nEOF"],
    ['a REST read of a pull request', 'gh api repos/o/r/pulls/3 --jq .head.ref'],
    ['a REST merge', 'gh api repos/o/r/pulls/3/merge -X PUT'],
  ])('passes %s without reading git', (_shape, command) => {
    const world = buildWorld([ROUTE]);

    expect(apiChangeNeedsValidation.run(buildBashInput(command), world)).toBe(PASS);
    expect(world.calls).toEqual([]);
  });

  it('passes a call with no input without reading git', () => {
    const world = buildWorld([ROUTE]);
    const input: HookInput = { hook_event_name: 'PreToolUse', tool_name: 'Bash' };

    expect(apiChangeNeedsValidation.run(input, world)).toBe(PASS);
    expect(world.calls).toEqual([]);
  });
});
