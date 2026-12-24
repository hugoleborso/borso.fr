import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { screenFits } from './screen-fits.core.ts';

const TALL_PAGE = {
  element: 'the page',
  isPage: true,
  mark: null,
  isMovedByPage: false,
  isTextField: false,
  isTextViewer: false,
  isScrollable: true,
  axis: 'down',
  contentPx: 1200,
  viewPx: 667,
  listCount: 0,
  strangerCount: 0,
  listedPx: 0,
  markedPx: 0,
  screenHeightPx: 667,
};
const FAULT = 'the page scrolls down: 1200 px in 667 px, 0 px of it one list';
const TALL = printScan([TALL_PAGE]);

function printScan(measures: readonly unknown[]): string {
  return JSON.stringify(JSON.stringify(measures));
}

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
      text: expect.stringContaining(`${FAULT}\n${FAULT}`),
    });
    expect(runs.slice(0, 2)).toEqual([
      ['agent-browser', 'eval', '<scan>'],
      ['agent-browser', '--session', 'phone', 'eval', '<scan>'],
    ]);
  });

  it.each([
    ['a screen that fits', printScan([{ ...TALL_PAGE, contentPx: 667 }])],
    ['a list that explains the scroll', printScan([{ ...TALL_PAGE, listedPx: 900 }])],
    ['a page that measures nothing', '"[]"'],
    ['an answer that is not a scan', '✗ Evaluation error: "[no page]"'],
    ['an answer cut short', '"[half"'],
    ['an answer without its opening quote', '[]"'],
    ['an answer followed by a warning', '"[]" slow'],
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

describe('the scan', () => {
  it('measures the page by itself, without anything of this repository', () => {
    const { world } = createWorld('');
    const scans: string[] = [];
    screenFits.run(buildInput('agent-browser screenshot /tmp/a.png'), {
      ...world,
      run: (_command, args) => {
        scans.push(args.at(-1) ?? '');
        return { status: 0, stdout: '', stderr: '' };
      },
    });
    const page = {
      scrollHeight: 1200,
      clientHeight: 667,
      scrollWidth: 375,
      clientWidth: 375,
      getAttribute: () => null,
      matches: () => false,
      querySelectorAll: () => [],
    };
    const document = {
      scrollingElement: page,
      body: { querySelectorAll: () => [] },
      querySelectorAll: () => [],
    };
    const window = {
      document,
      innerHeight: 667,
      getComputedStyle: () => ({ overflowX: 'visible', overflowY: 'visible' }),
    };
    const answer: unknown = runInNewContext(scans[0] ?? '', { window });
    expect(JSON.parse(String(answer))).toEqual([
      TALL_PAGE,
      { ...TALL_PAGE, axis: 'sideways', contentPx: 375, viewPx: 375 },
    ]);
  });
});
