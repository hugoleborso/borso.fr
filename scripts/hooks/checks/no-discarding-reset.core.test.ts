import { describe, expect, it, vi } from 'vitest';
import type { HookInput, HookWorld } from '../check.core.ts';
import { noDiscardingReset } from './no-discarding-reset.core.ts';

const DIRTY_WORLD: HookWorld = {
  projectDirectory: '/repository',
  readEnvironment: () => undefined,
  readText: () => null,
  run: () => ({ status: 0, stdout: ' M a.ts\n', stderr: '' }),
};

const SAVE = '{ mkdir -p "$HOME/.cache/discarded-work" &&';
const PATCH = '> "$HOME/.cache/discarded-work"/"$(date +%Y%m%dT%H%M%S%N)".patch &&';

function bash(command: unknown): HookInput {
  return { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command } };
}

function quote(command: unknown): string | null {
  const verdict = noDiscardingReset.run(bash(command), DIRTY_WORLD);
  return verdict.kind === 'refuse'
    ? (verdict.lines.at(-2)?.replace('[no-discarding-reset] ', '') ?? null)
    : null;
}

// @FollowsBlueprint test-pure-unit
describe('noDiscardingReset', () => {
  it('fires only on Bash', () => {
    expect(noDiscardingReset.tools?.test('Bash')).toBe(true);
    expect(noDiscardingReset.tools?.test('Write')).toBe(false);
  });

  it('refuses a hard reset and quotes it behind a save of what it drops against HEAD', () => {
    expect(noDiscardingReset.run(bash('git reset --hard'), DIRTY_WORLD)).toEqual({
      kind: 'refuse',
      rule: 'no-discarding-reset',
      summary: 'discarded uncommitted work without saving it first',
      lines: [
        '[no-discarding-reset] A hard reset, a checkout or a restore drops uncommitted work with no way back.',
        '[no-discarding-reset] Send this instead, which first has git diff save what it drops to a patch in ~/.cache/discarded-work:',
        `[no-discarding-reset] ${SAVE} git diff --binary --no-color HEAD ${PATCH} git reset --hard; }`,
        '[no-discarding-reset] To bring it back, from the same checkout: git apply "$(ls -t ~/.cache/discarded-work/*.patch | head -1)"',
      ],
    });
  });

  it.each([
    ['git reset --keep', 'git diff --binary --no-color HEAD'],
    ['git reset --merge', 'git diff --binary --no-color HEAD'],
    ['git checkout -- a.ts', 'git diff --binary --no-color -- a.ts'],
    ['git checkout --', 'git diff --binary --no-color'],
    ['git checkout main -- a.ts', 'git diff --binary --no-color HEAD -- a.ts'],
    ['git checkout -q .', 'git diff --binary --no-color -- .'],
    ['git restore a.ts b.ts', 'git diff --binary --no-color -- a.ts b.ts'],
    ['git restore --worktree a.ts', 'git diff --binary --no-color -- a.ts'],
    ['git restore -- -odd.ts', 'git diff --binary --no-color -- -odd.ts'],
    ['git restore -W -- x.ts', 'git diff --binary --no-color -- x.ts'],
    ['git restore -s HEAD~1 c.ts', 'git diff --binary --no-color HEAD -- c.ts'],
    ['git restore --source=main c.ts', 'git diff --binary --no-color HEAD -- c.ts'],
    ['git restore --staged -W a.ts', 'git diff --binary --no-color HEAD -- a.ts'],
    ['git restore .', 'git diff --binary --no-color -- .'],
    [
      'git -C "$W" -c core.x=1 --no-pager reset --hard',
      'git -C "$W" -c core.x=1 --no-pager diff --binary --no-color HEAD',
    ],
  ])('saves the right diff before %j', (command, diff) => {
    expect(quote(command)).toBe(`${SAVE} ${diff} ${PATCH} ${command}; }`);
  });

  it('wraps each discard in place, so the operators around it keep their meaning', () => {
    expect(quote('x || git restore a.ts 2>&1 | tail && git reset --hard')).toBe(
      `x || ${SAVE} git diff --binary --no-color -- a.ts ${PATCH} git restore a.ts 2>&1; } | tail && ` +
        `${SAVE} git diff --binary --no-color HEAD ${PATCH} git reset --hard; }`,
    );
  });

  it.each([
    'git -C "$W" reset --hard',
    'x || git restore a.ts 2>&1 | tail && git checkout -- b.ts',
  ])('passes the command its refusal quotes for %j, so a resend runs', (command) => {
    expect(quote(quote(command))).toBeNull();
  });

  it('quotes only the discard whose save is missing', () => {
    const saved = `${SAVE} git diff --binary --no-color HEAD ${PATCH} git reset --hard; }`;
    expect(quote(`${saved} && git restore a.ts`)).toBe(
      `${saved} && ${SAVE} git diff --binary --no-color -- a.ts ${PATCH} git restore a.ts; }`,
    );
    expect(
      quote(`${SAVE} git diff --binary --no-color ${PATCH} git reset --hard; }`),
    ).not.toBeNull();
  });

  it.each([
    'git reset --soft HEAD~1',
    'git reset',
    'git checkout main',
    'git checkout ./a.ts',
    'git restore --staged a.ts',
    'git restore -S a.ts',
    'git status; git log | head',
    'echo "git reset --hard"',
    'cat <<EOF\ngit reset --hard\nEOF',
    'gitx reset --hard',
    'git',
    '',
  ])('passes %j, because it discards no working tree', (command) => {
    expect(quote(command)).toBeNull();
  });

  describe('on a checkout with no tracked change', () => {
    const run = vi.fn<HookWorld['run']>(() => ({ status: 0, stdout: '', stderr: '' }));
    const cleanWorld: HookWorld = { ...DIRTY_WORLD, run };

    it.each([
      ['git reset --hard claude/x', ['--']],
      ['git checkout -- a.ts', ['--', 'a.ts']],
      ['git checkout claude/x -- docs/x/spec.md', ['--', 'docs/x/spec.md']],
      ['git restore a.ts', ['--', 'a.ts']],
    ])('passes %j, after reading only the paths it names', (command, paths) => {
      expect(noDiscardingReset.run(bash(command), cleanWorld).kind).toBe('pass');
      expect(run).toHaveBeenLastCalledWith('git', [
        'status',
        '--porcelain',
        '--untracked-files=no',
        ...paths,
      ]);
    });

    it.each([
      ['git -C /w/agent-1 reset --hard claude/x', ['--']],
      ['git -C ../other checkout -- a.ts', ['--', 'a.ts']],
    ])('passes %j, after reading the checkout it names', (command, paths) => {
      expect(noDiscardingReset.run(bash(command), cleanWorld).kind).toBe('pass');
      expect(run).toHaveBeenLastCalledWith('git', [
        '-C',
        command.split(' ')[2],
        'status',
        '--porcelain',
        '--untracked-files=no',
        ...paths,
      ]);
    });

    it.each([
      'git -C "$W" reset --hard',
      'git -C ../other -c core.x=1 reset --hard',
      'echo x > a.ts && git reset --hard',
      'git reset --hard && echo x > a.ts',
      'git checkout -- a.ts "$FILE"',
      'git restore src/$FILE',
    ])('still refuses %j, whose tree it has not read', (command) => {
      expect(noDiscardingReset.run(bash(command), cleanWorld).kind).toBe('refuse');
    });

    it('still refuses when git cannot read the checkout', () => {
      run.mockReturnValueOnce({ status: 128, stdout: '', stderr: 'fatal' });
      expect(noDiscardingReset.run(bash('git reset --hard'), cleanWorld).kind).toBe('refuse');
    });
  });

  it('lets a call with no command through', () => {
    expect(quote(undefined)).toBeNull();
    expect(
      noDiscardingReset.run({ hook_event_name: 'PreToolUse', tool_name: 'Bash' }, DIRTY_WORLD).kind,
    ).toBe('pass');
  });
});
