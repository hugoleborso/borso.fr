import { describe, expect, it } from 'vitest';
import { type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { screenFits } from './screen-fits.core.ts';

const TALL = '"[\\"the page scrolls down: 1200 px in 667 px, 0 px of it one list\\"]"';

function createWorld(scan: string): { world: HookWorld; runs: string[][] } {
  const runs: string[][] = [];
  const world: HookWorld = {
    projectDirectory: '/repository',
    readEnvironment: () => undefined,
    readText: () => null,
    run: (command, args) => {
      runs.push([command, ...args.map((arg) => (arg.startsWith('(()') ? '<scan>' : arg))]);
      return { status: 0, stdout: `${scan}\n`, stderr: '' };
    },
  };
  return { world, runs };
}

function buildInput(command: unknown): HookInput {
  return { hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command } };
}

// @FollowsBlueprint test-pure-unit
describe('screenFits', () => {
  it('answers Bash calls only', () => {
    expect(screenFits.tools?.test('Bash')).toBe(true);
    expect(screenFits.tools?.test('BashOutput')).toBe(false);
    expect(screenFits.tools?.test('RunBash')).toBe(false);
  });

  it('reports each screen that scrolls, scanned in the session of its screenshot', () => {
    const { world, runs } = createWorld(TALL);
    const command =
      'agent-browser screenshot /tmp/a.png && agent-browser --session phone screenshot /tmp/b.png';
    expect(screenFits.run(buildInput(command), world)).toEqual({
      kind: 'context',
      text: expect.stringMatching(/^\[screen-fits\][\s\S]*Product invariants/u),
    });
    expect(screenFits.run(buildInput(command), world)).toMatchObject({
      text: expect.stringContaining(`${TALL}\n${TALL}`),
    });
    expect(runs.slice(0, 2)).toEqual([
      ['agent-browser', 'eval', '<scan>'],
      ['agent-browser', '--session', 'phone', 'eval', '<scan>'],
    ]);
  });

  it.each([
    ['a screen that fits', '"[]"'],
    ['an answer that is not a scan', '✗ Evaluation error: "[no page]"'],
    ['an answer cut short', '"[half"'],
  ])('says nothing for %s', (_shape, scan) => {
    const { world } = createWorld(scan);
    expect(screenFits.run(buildInput('agent-browser screenshot /tmp/a.png'), world)).toEqual(PASS);
  });

  it('runs nothing without a screenshot or without a command', () => {
    const { world, runs } = createWorld(TALL);
    expect(screenFits.run(buildInput('agent-browser open http://localhost'), world)).toEqual(PASS);
    expect(screenFits.run(buildInput(undefined), world)).toEqual(PASS);
    expect(screenFits.run({ hook_event_name: 'PostToolUse', tool_name: 'Bash' }, world)).toEqual(
      PASS,
    );
    expect(runs).toEqual([]);
  });
});
