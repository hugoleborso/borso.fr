import { describe, expect, it } from 'vitest';
import { type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { noWholeBrowserSuite } from './no-whole-browser-suite.core.ts';

const WORLD: HookWorld = {
  projectDirectory: '/repository',
  readEnvironment: () => undefined,
  readText: () => null,
  run: () => ({ status: 0, stdout: '', stderr: '' }),
};

function buildInput(command: unknown): HookInput {
  return { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command } };
}

// @FollowsBlueprint test-pure-unit
describe('noWholeBrowserSuite', () => {
  it('answers Bash calls only, like its settings matcher', () => {
    expect(noWholeBrowserSuite.tools?.test('Bash')).toBe(true);
    expect(noWholeBrowserSuite.tools?.test('BashOutput')).toBe(false);
    expect(noWholeBrowserSuite.tools?.test('RunBash')).toBe(false);
  });

  it('refuses the whole suite and says how to run a part of it', () => {
    expect(
      noWholeBrowserSuite.run(
        buildInput('pnpm --filter @borso-app/archipel run test:browser 2>&1 | tail -40'),
        WORLD,
      ),
    ).toEqual({
      kind: 'refuse',
      rule: 'no-whole-browser-suite',
      summary: 'ran a whole browser suite, which CI runs on the pull request',
      lines: [
        '[no-whole-browser-suite] CI runs every browser file on the pull request. Run the ones that measure what you changed:',
        '[no-whole-browser-suite]   pnpm --filter <pkg> run test:browser <file>',
        '[no-whole-browser-suite] After a red run, rerun the red tests alone:',
        '[no-whole-browser-suite]   pnpm --filter <pkg> run test:browser <file> -t "<test name>"',
      ],
    });
  });

  it.each([
    ['after other commands', 'cd apps/archipel && pnpm run typecheck; pnpm run test:browser'],
    ['with a flag only', 'pnpm run test:browser --reporter=verbose'],
    ['through its config', 'pnpm exec vitest run --config vitest.browser.config.ts'],
    ['through its config as one word', 'pnpm exec vitest run --config=vitest.browser.config.ts'],
    ['through a path to its config', 'vitest run --config apps/archipel/vitest.browser.config.ts'],
  ])('refuses it %s', (_shape, command) => {
    expect(noWholeBrowserSuite.run(buildInput(command), WORLD).kind).toBe('refuse');
  });

  it.each([
    ['one file', 'pnpm run test:browser short-phone'],
    ['a test name', 'pnpm run test:browser -t "keeps the board still"'],
    ['a file through the config', 'pnpm exec vitest run --config vitest.browser.config.ts phone'],
    ['a file before the config', 'pnpm exec vitest run phone --config vitest.browser.config.ts'],
    ['a call that names no script', 'pnpm --version'],
    ['another suite', 'pnpm run test:core'],
    ['another config', 'pnpm exec vitest run --config vitest.config.ts'],
    ['a config with a longer name', 'pnpm exec vitest run --config vitest.browser.config.ts.bak'],
    ['a config whose name ends alike', 'vitest run --config old-vitest.browser.config.ts'],
    ['a search for the script', 'grep test:browser package.json'],
  ])('lets %s through', (_shape, command) => {
    expect(noWholeBrowserSuite.run(buildInput(command), WORLD)).toBe(PASS);
  });

  it('passes a call with no command', () => {
    expect(noWholeBrowserSuite.run(buildInput(undefined), WORLD)).toBe(PASS);
    expect(
      noWholeBrowserSuite.run({ hook_event_name: 'PreToolUse', tool_name: 'Bash' }, WORLD),
    ).toBe(PASS);
  });
});
