import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { SCROLL_SCAN } from '../../screens/scroll-scan-script.ts';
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
      text: expect.stringMatching(
        /^\[screen-fits\][\s\S]*Product invariants[\s\S]*screens\.ts <folder> first\.$/u,
      ),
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
    ['a page a menu locks', '"not judged, the page is locked with 147 px under the window"'],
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

interface DrawnRow {
  top: number;
  bottom: number;
  setSize?: number;
}

const VIEW_PX = 667;
const PAGE_PX = 6141;
const LIST_PX = 5632;

function scanPageHolding(
  rows: readonly DrawnRow[],
  pagePx = PAGE_PX,
  windowSize = { innerWidth: 375, innerHeight: VIEW_PX },
  listBox = { overflow: 'visible', height: LIST_PX },
): unknown {
  const scans: string[] = [];
  const { world } = createWorld('"[]"');
  screenFits.run(buildInput('agent-browser screenshot /tmp/a.png'), {
    ...world,
    run: (_command, args) => {
      scans.push(args.at(-1) ?? '');
      return { status: 0, stdout: '', stderr: '' };
    },
  });
  const root = {
    scrollHeight: pagePx,
    clientHeight: VIEW_PX,
    scrollWidth: 375,
    clientWidth: 375,
    parentElement: null,
    matches: () => false,
    querySelectorAll: () => [list],
  };
  const list = {
    parentElement: root,
    getBoundingClientRect: () => ({ width: 343, height: listBox.height }),
    children: rows.map(({ top, bottom, setSize }) => ({
      getAttribute: (name: string) =>
        name === 'aria-setsize' && setSize !== undefined ? String(setSize) : null,
      getBoundingClientRect: () => ({ top, bottom, width: 343, height: bottom - top }),
    })),
  };
  const answer: unknown = runInNewContext(scans[0] ?? '', {
    ...windowSize,
    document: { scrollingElement: root, body: { querySelectorAll: () => [] } },
    getComputedStyle: (element: unknown) => {
      const overflow = element === list ? listBox.overflow : 'visible';
      return { overflowX: overflow, overflowY: overflow };
    },
  });
  return readAnswer(answer);
}

function readAnswer(answer: unknown): unknown {
  return typeof answer === 'string' && answer.startsWith('[') ? JSON.parse(answer) : answer;
}

function scanLockedPage(
  heights: { root: number; body: number },
  overflow = 'hidden',
  notesPx = 200,
): unknown {
  const box = { clientHeight: VIEW_PX, scrollWidth: 375, clientWidth: 375 };
  const root = {
    ...box,
    scrollHeight: heights.root,
    matches: () => false,
    querySelectorAll: () => [],
  };
  const notes = {
    scrollHeight: notesPx,
    clientHeight: 200,
    scrollWidth: 300,
    clientWidth: 300,
    tagName: 'DIV',
    textContent: 'Notes',
    getAttribute: () => null,
    matches: () => false,
    querySelectorAll: () => [],
  };
  const body = { ...box, scrollHeight: heights.body, querySelectorAll: () => [notes] };
  const answer: unknown = runInNewContext(SCROLL_SCAN, {
    innerWidth: 375,
    innerHeight: VIEW_PX,
    document: { scrollingElement: root, body },
    getComputedStyle: (element: unknown) => {
      const value = element === notes ? 'auto' : overflow;
      return { overflowX: value, overflowY: value };
    },
  });
  return readAnswer(answer);
}

describe('the scan, on a page that holds one list', () => {
  const HALF_DRAWN = [
    { top: 0, bottom: 88 },
    { top: 2728, bottom: 2816 },
  ];

  it('counts the full height of a list that draws only its visible rows', () => {
    expect(scanPageHolding(HALF_DRAWN.map((row) => ({ ...row, setSize: 64 })))).toEqual([]);
  });

  it.each([
    ['says nothing of its size', undefined],
    ['draws all the rows it announces', 2],
  ])('counts only the rows of a list that %s', (_shape, setSize) => {
    expect(
      scanPageHolding(HALF_DRAWN.map((row) => (setSize === undefined ? row : { ...row, setSize }))),
    ).toEqual(['the page scrolls down: 6141 px in 667 px, 2816 px of it one list']);
  });

  const SHORT_LIST = [
    { top: 0, bottom: 44 },
    { top: 44, bottom: 88 },
  ];

  it('reports a page whose short list only happens to be as tall as the overflow', () => {
    expect(scanPageHolding(SHORT_LIST, 676)).toEqual([
      'the page scrolls down: 676 px in 667 px, 88 px of it one list',
    ]);
  });

  it.each([
    ['held sideways', { innerWidth: 667, innerHeight: 375 }],
    ['narrower than 375 px', { innerWidth: 320, innerHeight: 568 }],
  ])(
    'says it judged nothing on a phone %s, where the rule asks only that all is reached',
    (_shape, size) => {
      expect(scanPageHolding(SHORT_LIST, 676, size)).toBe(
        'not judged, a window under 375x553 may scroll',
      );
    },
  );

  it.each([
    ['its own box', { root: 700, body: 667 }],
    ['the box of its body', { root: 667, body: 700 }],
  ])('says it judged nothing on a locked page that hides 33 px of %s', (_shape, heights) => {
    expect(scanLockedPage(heights)).toBe(
      'not judged, the page is locked with 33 px under the window',
    );
  });

  it('finds nothing on a locked page that hides one pixel or none, or on a page that is not locked', () => {
    expect(scanLockedPage({ root: 668, body: 667 })).toEqual([]);
    expect(scanLockedPage({ root: 667, body: 700 }, 'visible')).toEqual([]);
  });

  it('keeps a finding of a locked page over the news that it is locked', () => {
    expect(scanLockedPage({ root: 667, body: 700 }, 'hidden', 400)).toEqual([
      'div "Notes" scrolls down: 400 px in 200 px, 0 px of it one list',
    ]);
  });

  it('reports a scroll on the lowest phone that must hold a screen whole', () => {
    expect(scanPageHolding(SHORT_LIST, 676, { innerWidth: 375, innerHeight: 553 })).toHaveLength(1);
  });

  it('counts only the box of a list that scrolls on its own, so its hidden rows excuse no page scroll', () => {
    const phone = { innerWidth: 375, innerHeight: VIEW_PX };
    const longRows = [
      { top: 0, bottom: 44 },
      { top: 656, bottom: 700 },
    ];
    expect(scanPageHolding(longRows, 685, phone)).toEqual([]);
    expect(scanPageHolding(longRows, 685, phone, { overflow: 'auto', height: 44 })).toEqual([
      'the page scrolls down: 685 px in 667 px, 44 px of it one list',
    ]);
  });

  it('counts nothing for a list of a single row', () => {
    expect(scanPageHolding([{ top: 0, bottom: 5632 }])).toEqual([
      'the page scrolls down: 6141 px in 667 px, 0 px of it one list',
    ]);
  });
});
