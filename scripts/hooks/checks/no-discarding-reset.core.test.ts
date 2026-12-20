import { describe, expect, it } from 'vitest';
import type { HookInput, HookWorld } from '../check.core.ts';
import { noDiscardingReset } from './no-discarding-reset.core.ts';

const NO_WORLD: HookWorld = {
  projectDirectory: '/repository',
  readEnvironment: () => undefined,
  readText: () => null,
  run: () => ({ status: 0, stdout: '', stderr: '' }),
};

const SAVE = '{ mkdir -p "$HOME/.cache/discarded-work" &&';
const PATCH = '> "$HOME/.cache/discarded-work"/"$(date +%Y%m%dT%H%M%S%N)".patch &&';

function bash(command: unknown): HookInput {
  return { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command } };
}

function rewrite(command: unknown): string | null {
  const verdict = noDiscardingReset.run(bash(command), NO_WORLD);
  if (verdict.kind === 'pass') return null;
  return verdict.kind === 'rewrite' ? verdict.command : verdict.kind;
}

// @FollowsBlueprint test-pure-unit
describe('noDiscardingReset', () => {
  it('fires only on Bash', () => {
    expect(noDiscardingReset.tools?.test('Bash')).toBe(true);
    expect(noDiscardingReset.tools?.test('Write')).toBe(false);
  });

  it('saves what a hard reset drops against HEAD, then runs it, and says how to apply it back', () => {
    const verdict = noDiscardingReset.run(
      { ...bash('git reset --hard'), tool_input: { command: 'git reset --hard', timeout: 5 } },
      NO_WORLD,
    );
    expect(verdict).toEqual({
      kind: 'rewrite',
      command: `${SAVE} git diff --binary --no-color HEAD ${PATCH} git reset --hard; }`,
      text: [
        '[no-discarding-reset] The discard ran after git diff saved what it drops to a patch in ~/.cache/discarded-work.',
        '[no-discarding-reset] To bring it back, from the same checkout: git apply "$(ls -t ~/.cache/discarded-work/*.patch | head -1)"',
      ].join('\n'),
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
    expect(rewrite(command)).toBe(`${SAVE} ${diff} ${PATCH} ${command}; }`);
  });

  it('wraps each discard in place, so the operators around it keep their meaning', () => {
    expect(rewrite('x || git restore a.ts 2>&1 | tail && git reset --hard')).toBe(
      `x || ${SAVE} git diff --binary --no-color -- a.ts ${PATCH} git restore a.ts 2>&1; } | tail && ` +
        `${SAVE} git diff --binary --no-color HEAD ${PATCH} git reset --hard; }`,
    );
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
  ])('leaves %j as it is, because it discards no working tree', (command) => {
    expect(rewrite(command)).toBeNull();
  });

  it('lets a call with no command through', () => {
    expect(rewrite(undefined)).toBeNull();
    expect(
      noDiscardingReset.run({ hook_event_name: 'PreToolUse', tool_name: 'Bash' }, NO_WORLD).kind,
    ).toBe('pass');
  });
});
