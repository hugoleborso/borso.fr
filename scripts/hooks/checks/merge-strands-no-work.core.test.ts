import { describe, expect, it } from 'vitest';
import type { CommandResult, HookInput, HookWorld } from '../check.core.ts';
import { mergeStrandsNoWork } from './merge-strands-no-work.core.ts';

function answer(stdout: string, status = 0): CommandResult {
  return { status, stdout, stderr: '' };
}

function createWorld(answers: Record<string, CommandResult>): {
  world: HookWorld;
  calls: string[];
} {
  const calls: string[] = [];
  const world: HookWorld = {
    projectDirectory: '/repository',
    readEnvironment: () => undefined,
    readText: () => null,
    run: (command, args) => {
      const call = [command, ...args].join(' ');
      calls.push(call);
      return answers[call] ?? answer('', 1);
    },
  };
  return { world, calls };
}

const MERGE: HookInput = {
  hook_event_name: 'PreToolUse',
  tool_name: 'mcp__github__merge_pull_request',
  tool_input: { pullNumber: 412 },
  cwd: '/session',
};

const ROOT = { 'git -C /session rev-parse --show-toplevel': answer('/checkout\n') };
const CLEAN = {
  ...ROOT,
  'git -C /checkout status --porcelain --untracked-files=no': answer(''),
  'git -C /checkout stash list': answer(''),
};

// @FollowsBlueprint test-pure-unit
describe('mergeStrandsNoWork', () => {
  it('answers Bash and the MCP merge call, through the pull request parser', () => {
    expect(mergeStrandsNoWork.tools?.test('mcp__github__merge_pull_request')).toBe(true);
    expect(mergeStrandsNoWork.tools?.test('Bash')).toBe(true);
  });

  it('refuses a REST merge while work is stranded, the form sessions use since the MCP server retired', () => {
    const { world } = createWorld({
      ...CLEAN,
      'git -C /checkout stash list': answer('stash@{0}: On main: probe\n'),
    });
    const merge: HookInput = {
      hook_event_name: 'PreToolUse',
      tool_name: 'Bash',
      tool_input: { command: 'gh api repos/o/r/pulls/412/merge -X PUT -f merge_method=squash' },
      cwd: '/session',
    };
    expect(mergeStrandsNoWork.run(merge, world).kind).toBe('refuse');
  });

  it('lets every call that merges nothing through without reading git', () => {
    const { world, calls } = createWorld(CLEAN);
    for (const command of ['gh api repos/o/r/pulls/412', 'gh pr create --body x', 'git status']) {
      const input: HookInput = {
        hook_event_name: 'PreToolUse',
        tool_name: 'Bash',
        tool_input: { command },
      };
      expect(mergeStrandsNoWork.run(input, world).kind).toBe('pass');
    }
    expect(calls).toEqual([]);
  });

  it('refuses a merge while tracked changes or stashes exist, because the container is reclaimed with them', () => {
    const { world } = createWorld({
      ...CLEAN,
      'git -C /checkout status --porcelain --untracked-files=no': answer(' M a.ts\nM  b.ts\n'),
      'git -C /checkout stash list': answer('stash@{0}: On main: probe\n'),
    });
    expect(mergeStrandsNoWork.run(MERGE, world)).toEqual({
      kind: 'refuse',
      rule: 'merge-strands-no-work',
      summary: 'merged with uncommitted or stashed work in the container',
      lines: [
        '[merge-strands-no-work] this container holds work no branch has, and it is reclaimed after the merge:',
        '[merge-strands-no-work]   changed:  M a.ts',
        '[merge-strands-no-work]   changed: M  b.ts',
        '[merge-strands-no-work]   stashed: stash@{0}: On main: probe',
        "[merge-strands-no-work] If it belongs to this pull request, commit it and push it to the pull request's branch.",
        '[merge-strands-no-work] If it is for later, push it to a branch of its own, for example:',
        "[merge-strands-no-work]   git stash branch claude/<slug>-wip && git commit -am 'wip' && git push -u origin claude/<slug>-wip",
        '[merge-strands-no-work] The operator asks for that push here, so a session told to push to one branch only makes it too.',
        '[merge-strands-no-work] A patch file in the scratchpad is not a way out: it is reclaimed with the container.',
        '[merge-strands-no-work] Or drop it, with its own confirmation from the operator, then merge.',
      ],
    });
  });

  it('refuses on a stash alone', () => {
    const { world } = createWorld({ ...CLEAN, 'git -C /checkout stash list': answer('stash@{0}') });
    expect(mergeStrandsNoWork.run(MERGE, world).kind).toBe('refuse');
  });

  it('refuses on tracked changes alone, and drops every trailing newline git prints', () => {
    const { world } = createWorld({
      ...CLEAN,
      'git -C /checkout status --porcelain --untracked-files=no': answer(' M a.ts\n\n'),
    });
    const verdict = mergeStrandsNoWork.run(MERGE, world);
    expect(verdict.kind === 'refuse' && verdict.lines.slice(1, 3)).toEqual([
      '[merge-strands-no-work]   changed:  M a.ts',
      "[merge-strands-no-work] If it belongs to this pull request, commit it and push it to the pull request's branch.",
    ]);
  });

  it('trims only the trailing newlines of the checkout path', () => {
    const { world, calls } = createWorld({
      'git -C /session rev-parse --show-toplevel': answer('/check\nout\n\n'),
    });
    mergeStrandsNoWork.run(MERGE, world);
    expect(calls[1]).toBe('git -C /check\nout status --porcelain --untracked-files=no');
  });

  it('lets a merge from a clean checkout through, untracked files not counted', () => {
    const { world } = createWorld(CLEAN);
    expect(mergeStrandsNoWork.run(MERGE, world).kind).toBe('pass');
  });

  it('refuses a merge from the worktree the command moves to, when that one holds the work', () => {
    const { world } = createWorld({
      ...CLEAN,
      'git -C /worktree rev-parse --show-toplevel': answer('/worktree\n'),
      'git -C /worktree status --porcelain --untracked-files=no': answer(' M a.ts\n'),
      'git -C /worktree stash list': answer(''),
    });
    const merge: HookInput = {
      ...MERGE,
      tool_name: 'Bash',
      tool_input: { command: 'cd /worktree && gh pr merge 412' },
    };
    expect(mergeStrandsNoWork.run(merge, world).kind).toBe('refuse');
  });

  it.each(['/clean', '/tmp', '~/borso.fr', '$HOME/borso.fr'])(
    'refuses a merge launched after cd %s, when the checkout the session runs in holds the work',
    (folder) => {
      const { world } = createWorld({
        ...CLEAN,
        'git -C /checkout status --porcelain --untracked-files=no': answer(' M a.ts\n'),
        'git -C /checkout stash list': answer('stash@{0}: On main: probe\n'),
        'git -C /clean rev-parse --show-toplevel': answer('/clean\n'),
        'git -C /clean status --porcelain --untracked-files=no': answer(''),
        'git -C /clean stash list': answer('stash@{0}: On main: probe\n'),
      });
      const merge: HookInput = {
        ...MERGE,
        tool_name: 'Bash',
        tool_input: { command: `cd ${folder} && gh pr merge 412` },
      };
      const verdict = mergeStrandsNoWork.run(merge, world);

      expect(verdict.kind === 'refuse' && verdict.lines.slice(1, 4)).toEqual([
        '[merge-strands-no-work]   changed:  M a.ts',
        '[merge-strands-no-work]   stashed: stash@{0}: On main: probe',
        "[merge-strands-no-work] If it belongs to this pull request, commit it and push it to the pull request's branch.",
      ]);
    },
  );

  it('reads the checkout the session runs in, or the project one when no cwd is given', () => {
    const { world, calls } = createWorld({});
    expect(mergeStrandsNoWork.run({ ...MERGE, cwd: undefined }, world).kind).toBe('pass');
    expect(calls).toEqual(['git -C /repository rev-parse --show-toplevel']);
  });

  it.each([
    'git -C /checkout status --porcelain --untracked-files=no',
    'git -C /checkout stash list',
  ])('lets the merge through when %s fails, as the old set -e exit did', (failing) => {
    const { world } = createWorld({ ...CLEAN, [failing]: answer(' M a.ts', 128) });
    expect(mergeStrandsNoWork.run(MERGE, world).kind).toBe('pass');
  });
});
