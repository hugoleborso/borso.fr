import { describe, expect, it } from 'vitest';
import { type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { npxRunsPnpmExec } from './npx-runs-pnpm-exec.core.ts';

const WORLD: HookWorld = {
  projectDirectory: '/repository',
  readEnvironment: () => undefined,
  readText: () => null,
  run: () => ({ status: 0, stdout: '', stderr: '' }),
};

function refusalLines(instead: string): string[] {
  return [
    '[npx-runs-pnpm-exec] npx downloads any name it cannot find in node_modules, Prettier included, which reformats files oxfmt owns.',
    '[npx-runs-pnpm-exec] A package script may already name this step, such as typecheck, lint, test:core or format: `pnpm run` lists them.',
    '[npx-runs-pnpm-exec] Otherwise send this instead, which runs only what the workspace installed:',
    `[npx-runs-pnpm-exec] ${instead}`,
  ];
}

function buildInput(command: unknown): HookInput {
  return { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command } };
}

function commandToSend(command: string): string | undefined {
  const verdict = npxRunsPnpmExec.run(buildInput(command), WORLD);
  return verdict.kind === 'refuse'
    ? verdict.lines.at(-1)?.replace('[npx-runs-pnpm-exec] ', '')
    : undefined;
}

// @FollowsBlueprint test-pure-unit
describe('npxRunsPnpmExec', () => {
  it('answers Bash calls only, like its settings matcher', () => {
    expect(npxRunsPnpmExec.tools?.test('Bash')).toBe(true);
    expect(npxRunsPnpmExec.tools?.test('Write')).toBe(false);
  });

  it('refuses npx and quotes the pnpm exec call to send, because npx downloads a tool the workspace does not install', () => {
    expect(npxRunsPnpmExec.run(buildInput('npx prettier --write api/src'), WORLD)).toEqual({
      kind: 'refuse',
      rule: 'npx-runs-pnpm-exec',
      summary: 'ran npx, which downloads a tool the workspace does not install',
      lines: refusalLines('pnpm exec prettier --write api/src'),
    });
  });

  it('drops --yes and -y, which pnpm exec has no use for', () => {
    expect(commandToSend('npx --yes -y tsc --noEmit')).toBe('pnpm exec tsc --noEmit');
  });

  it('quotes every npx of a chain as pnpm exec and the rest of each command as typed', () => {
    expect(commandToSend('cd apps/talos && npx tsc --noEmit; npx oxlint . > lint.log')).toBe(
      'cd apps/talos && pnpm exec tsc --noEmit; pnpm exec oxlint . > lint.log',
    );
  });

  it('leaves npx alone inside a quoted argument, such as a commit message', () => {
    expect(npxRunsPnpmExec.run(buildInput('git commit -m "drop npx tsc"'), WORLD)).toBe(PASS);
  });

  it('passes a call with no command text, or with no tool input at all', () => {
    expect(npxRunsPnpmExec.run(buildInput(undefined), WORLD)).toBe(PASS);
    expect(npxRunsPnpmExec.run({ hook_event_name: 'PreToolUse', tool_name: 'Bash' }, WORLD)).toBe(
      PASS,
    );
  });
});
