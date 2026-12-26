import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { type CommandResult, type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { screenshotPageHealth } from './screenshot-page-health.core.ts';

const THROWN = "✗ TypeError: Cannot read properties of undefined (reading '_leaflet_pos')";
const BROKEN_SCAN = String.raw`"[\"https://tiles.test/a.png\"]"`;
const HEADER =
  '[page-health] The page in that screenshot is broken, whatever the picture shows. A validation row this screenshot evidences FAILs, and an implementation slice is not done:';

interface Page {
  readonly scan: string;
  readonly errors: string;
}

function answer(stdout: string): CommandResult {
  return { status: 0, stdout, stderr: '' };
}

function createWorld(page: Page): { world: HookWorld; runs: string[][] } {
  const runs: string[][] = [];
  const world: HookWorld = {
    projectDirectory: '/repository',
    readEnvironment: () => undefined,
    readText: () => null,
    run: (command, args) => {
      runs.push([command, ...args.map((arg) => (arg.startsWith('(async') ? '<scan>' : arg))]);
      if (args.includes('eval')) return answer(`${page.scan}\n`);
      return answer(args.includes('--clear') ? '✓ Page errors cleared' : page.errors);
    },
  };
  return { world, runs };
}

function buildInput(command: unknown): HookInput {
  return { hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command } };
}

function readScan(): string {
  const scans: string[] = [];
  screenshotPageHealth.run(buildInput('agent-browser screenshot /tmp/a.png'), {
    ...createWorld({ scan: '', errors: '' }).world,
    run: (_command, args) => {
      scans.push(args.at(-1) ?? '');
      return answer('');
    },
  });
  return scans[0] ?? '';
}

function scanTab(href: string): unknown {
  return runInNewContext(readScan(), {
    location: { href },
    document: { querySelectorAll: () => [] },
  });
}

interface CoverPlace {
  readonly backgroundColor?: string;
  readonly backgroundImage?: string;
  readonly panelColor?: string;
  readonly position?: string;
  readonly height?: number;
  readonly isInControl?: boolean;
  readonly isInside?: boolean;
  readonly isParent?: boolean;
  readonly isShown?: boolean;
  readonly isOutside?: boolean;
}

function scanCoveredButton(place: CoverPlace): unknown {
  const panel = { contains: () => false, parentElement: { contains: () => true } };
  const cover = {
    parentElement: panel,
    tagName: 'DIV',
    contains: () => place.isParent === true,
    closest: () => (place.isInControl === true ? {} : null),
    getBoundingClientRect: () => ({ height: place.height ?? 52 }),
  };
  const button = {
    textContent: ' Back ',
    getAttribute: () => null,
    contains: () => place.isInside === true,
    checkVisibility: () => place.isShown ?? true,
    getBoundingClientRect: () => ({ left: 12, top: 8, width: 44, height: 40 }),
  };
  return runInNewContext(readScan(), {
    innerHeight: 667,
    location: { href: 'http://localhost:5173/' },
    getComputedStyle: (element: unknown) => ({
      backgroundColor:
        (element === panel ? place.panelColor : place.backgroundColor) ?? 'rgba(0, 0, 0, 0)',
      backgroundImage: place.backgroundImage ?? 'none',
      position: place.position ?? 'relative',
    }),
    document: {
      querySelectorAll: (selector: string) => (selector === 'a[href],button' ? [button] : []),
      elementFromPoint: (x: number, y: number) =>
        place.isOutside === true || x !== 34 || y !== 28 ? null : cover,
    },
  });
}

const HEALTHY: Page = { scan: '"[]"', errors: '' };
const SHOT = 'agent-browser screenshot /tmp/a.png';

// @FollowsBlueprint test-pure-unit
describe('screenshotPageHealth', () => {
  it('answers Bash calls only', () => {
    expect(screenshotPageHealth.tools?.test('Bash')).toBe(true);
    expect(screenshotPageHealth.tools?.test('Write')).toBe(false);
  });

  it('scans, reads and clears the errors of each screenshot, with the flags that chose its session', () => {
    const { world, runs } = createWorld(HEALTHY);
    const command = `${SHOT} && agent-browser --session phone screenshot /tmp/b.png`;
    expect(screenshotPageHealth.run(buildInput(command), world)).toEqual(PASS);
    expect(runs).toEqual([
      ['agent-browser', 'eval', '<scan>'],
      ['agent-browser', 'errors'],
      ['agent-browser', 'errors', '--clear'],
      ['agent-browser', '--session', 'phone', 'eval', '<scan>'],
      ['agent-browser', '--session', 'phone', 'errors'],
      ['agent-browser', '--session', 'phone', 'errors', '--clear'],
    ]);
  });

  it('reports a broken image and each thrown error, without the stack lines', () => {
    const { world } = createWorld({
      scan: BROKEN_SCAN,
      errors: `${THROWN}\n    at keepViewInside\n`,
    });
    expect(screenshotPageHealth.run(buildInput(SHOT), world)).toEqual({
      kind: 'context',
      text: `${HEADER}\n\nThe page holds: ${BROKEN_SCAN}\n${THROWN}`,
    });
  });

  it('reports an error on a page whose images all rendered', () => {
    const { world } = createWorld({ scan: '"[]"', errors: THROWN });
    expect(screenshotPageHealth.run(buildInput(SHOT), world)).toEqual({
      kind: 'context',
      text: `${HEADER}\n\n${THROWN}`,
    });
  });

  it('names a blank tab, which has no image to miss', async () => {
    expect(await scanTab('about:blank')).toBe(
      '["the tab in front is blank, see agent-browser tab"]',
    );
    expect(await scanTab('http://localhost:5173/')).toBe('[]');
  });

  it.each([
    [
      'names a button under an invisible box',
      {},
      ['nobody can tap "Back", under an invisible div'],
    ],
    ['accepts a button under a painted box', { backgroundColor: 'rgb(0, 0, 0)' }, []],
    ['accepts a button under a picture', { backgroundImage: 'url(a.png)' }, []],
    ['accepts a button under a clear row of a painted panel', { panelColor: 'rgb(0, 0, 0)' }, []],
    ['accepts a button scrolled under a fixed bar', { position: 'fixed' }, []],
    ['accepts a button scrolled under a sticky bar', { position: 'sticky' }, []],
    ['accepts a button under the backdrop of a menu', { height: 667 }, []],
    ['accepts a button under another control', { isInControl: true }, []],
    ['accepts a button its own icon covers', { isInside: true }, []],
    ['accepts a button its own parent answers for', { isParent: true }, []],
    ['accepts a hidden button', { isShown: false }, []],
    ['accepts a button outside the window', { isOutside: true }, []],
  ])('%s', async (_shape, place, findings) => {
    expect(JSON.parse(String(await scanCoveredButton(place)))).toEqual(findings);
  });

  it('reads an answer that is not a scan result as no finding, since it says nothing about the page', () => {
    const { world } = createWorld({ scan: '✗ Evaluation error: no page', errors: '' });
    expect(screenshotPageHealth.run(buildInput(SHOT), world)).toEqual(PASS);
  });

  it.each([
    ['another agent-browser command', 'agent-browser open http://localhost:5173/'],
    ['another tool given a screenshot word', 'echo screenshot'],
    ['no command', undefined],
  ])('runs nothing for %s', (_shape, command) => {
    const { world, runs } = createWorld({ scan: BROKEN_SCAN, errors: THROWN });
    expect(screenshotPageHealth.run(buildInput(command), world)).toEqual(PASS);
    expect(runs).toEqual([]);
  });

  it('runs nothing for a call that carries no input', () => {
    const { world, runs } = createWorld({ scan: BROKEN_SCAN, errors: THROWN });
    expect(
      screenshotPageHealth.run({ hook_event_name: 'PostToolUse', tool_name: 'Bash' }, world),
    ).toEqual(PASS);
    expect(runs).toEqual([]);
  });
});
