import { describe, expect, it } from 'vitest';
import { type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { noPrettier } from './no-prettier.core.ts';

function buildWorld(hasOxfmt: boolean): HookWorld {
  return {
    projectDirectory: '/repository',
    readEnvironment: () => undefined,
    readText: (path) => (hasOxfmt && path === 'node_modules/.bin/oxfmt' ? '#!/bin/sh' : null),
    run: () => ({ status: 0, stdout: '', stderr: '' }),
  };
}

function buildInput(command: unknown): HookInput {
  return { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command } };
}

const WITH_OXFMT = buildWorld(true);

// @FollowsBlueprint test-pure-unit
describe('noPrettier', () => {
  it('answers Bash calls only, like its settings matcher', () => {
    expect(noPrettier.tools?.test('Bash')).toBe(true);
    expect(noPrettier.tools?.test('BashOutput')).toBe(false);
  });

  it('drops a Prettier step and runs the rest, because the commit formats what it stages', () => {
    const command =
      "python3 - <<'EOF'\nprint(1)\nEOF\npnpm exec prettier --write a.ts >/dev/null 2>&1; echo m=$?";
    expect(noPrettier.run(buildInput(command), WITH_OXFMT)).toEqual({
      kind: 'rewrite',
      updatedInput: { command: "python3 - <<'EOF'\nprint(1)\nEOF\ntrue; echo m=$?" },
      text: '[no-prettier] This repository formats with oxfmt, and the commit formats what it stages (.husky/pre-commit), so nothing is formatted by hand. The Prettier step of this call was replaced with `true`, and the rest ran.',
    });
  });

  it.each([
    ['bare, after a chain', 'cd site && prettier --check .', 'cd site && true'],
    ['by path', 'node_modules/.bin/prettier -w a.ts', 'true'],
    ['behind a runner and its flags', 'npx --yes prettier --check . | tail -1', 'true | tail -1'],
    ['inside a substitution', 'echo $(yarn prettier -c .)', 'echo $(true)'],
    [
      'behind a wrapper that is itself a match',
      'timeout 9 pnpm exec prettier -c . && ls',
      'true && ls',
    ],
    ['twice', 'prettier -c a; ls; prettier -c b', 'true; ls; true'],
  ])('drops Prettier run %s', (_shape, command, rewritten) => {
    expect(noPrettier.run(buildInput(command), WITH_OXFMT)).toMatchObject({
      updatedInput: { command: rewritten },
    });
  });

  it.each([
    ['a search for the word', 'grep -rn prettier docs'],
    ['a quoted mention', 'echo "prettier --write" && ls'],
    ['a dependency install', 'pnpm add -D prettier'],
    ['a runner with nothing after its flags', 'npx --yes'],
    ['a heredoc body naming it', "cat > notes.md <<'EOF'\nprettier --write .\nEOF"],
  ])('lets %s through, since it runs nothing', (_shape, command) => {
    expect(noPrettier.run(buildInput(command), WITH_OXFMT)).toBe(PASS);
  });

  it('leaves a repository with no oxfmt binary alone, since the hook ships to Prettier repositories', () => {
    expect(noPrettier.run(buildInput('prettier --write .'), buildWorld(false))).toBe(PASS);
  });

  it('passes a call with no command or a command that is not text', () => {
    expect(noPrettier.run(buildInput(''), WITH_OXFMT)).toBe(PASS);
    expect(noPrettier.run(buildInput(42), WITH_OXFMT)).toBe(PASS);
    expect(noPrettier.run({ hook_event_name: 'PreToolUse', tool_name: 'Bash' }, WITH_OXFMT)).toBe(
      PASS,
    );
  });
});
