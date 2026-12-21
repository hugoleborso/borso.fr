import { describe, expect, it } from 'vitest';
import { type HookInput, type HookWorld, PASS, refuse } from '../check.core.ts';
import { mockupBeforeNewScreen } from './mockup-before-new-screen.core.ts';

interface WorldSetup {
  readonly committedScreens?: string;
  readonly untrackedScreens?: string;
  readonly committedSpecs?: string;
  readonly untrackedSpecs?: string;
  readonly specText?: string | null;
}

function gitCall(verb: string, pathspec: string): string {
  return verb === 'diff'
    ? `-C /repo diff --name-only --diff-filter=A origin/main -- ${pathspec}`
    : `-C /repo ls-files --others --exclude-standard -- ${pathspec}`;
}

function fakeWorld({
  committedScreens = '',
  untrackedScreens = '',
  committedSpecs = '',
  untrackedSpecs = '',
  specText = null,
}: WorldSetup): HookWorld {
  const outputs: Readonly<Record<string, string>> = {
    [gitCall('diff', 'apps/*/site/src/routes/*')]: committedScreens,
    [gitCall('ls-files', 'apps/*/site/src/routes/*')]: untrackedScreens,
    [gitCall('diff', 'docs/features/*/*/spec/spec.md')]: committedSpecs,
    [gitCall('ls-files', 'docs/features/*/*/spec/spec.md')]: untrackedSpecs,
  };
  return {
    projectDirectory: '/repo',
    readEnvironment: () => undefined,
    readText: (path) => (path === '/repo/docs/features/talos/x/spec/spec.md' ? specText : null),
    run: (command, args) => ({
      status: 0,
      stdout: command === 'git' ? (outputs[args.join(' ')] ?? '') : '',
      stderr: '',
    }),
  };
}

const EDIT: HookInput = { hook_event_name: 'PostToolUse', tool_name: 'Write' };
const SCREEN = 'apps/talos/site/src/routes/LearningsPage.tsx';
const SPEC = 'docs/features/talos/x/spec/spec.md';

// @FollowsBlueprint test-pure-unit
describe('mockupBeforeNewScreen', () => {
  it('fires after the shell and the file-writing tools', () => {
    for (const tool of ['Bash', 'Write', 'Edit', 'MultiEdit']) {
      expect(mockupBeforeNewScreen.tools?.test(tool)).toBe(true);
    }
    for (const tool of ['Read', 'AWrite', 'Editor']) {
      expect(mockupBeforeNewScreen.tools?.test(tool)).toBe(false);
    }
  });

  it('passes while the branch adds no screen, since a change inside one needs no mockup', () => {
    expect(mockupBeforeNewScreen.run(EDIT, fakeWorld({}))).toBe(PASS);
  });

  it('passes a new test file under routes, which adds no screen', () => {
    const world = fakeWorld({
      untrackedScreens: 'apps/talos/site/src/routes/LearningsPage.test.tsx\n',
    });

    expect(mockupBeforeNewScreen.run(EDIT, world)).toBe(PASS);
  });

  it('refuses a new screen on a branch whose spec links no mockup', () => {
    const world = fakeWorld({
      untrackedScreens: `${SCREEN}\n`,
      committedSpecs: `${SPEC}\n`,
      specText: '# Spec\n',
    });

    expect(mockupBeforeNewScreen.run(EDIT, world)).toEqual(
      refuse(
        'mockup-before-new-screen',
        `${SCREEN} adds a screen the operator has not seen as a mockup`,
        [
          'A new screen starts from a mockup the operator chose. A change inside an existing screen needs none.',
          "Draw it as a Design artifact, show it, and link it from the branch's spec.md before the screen's code.",
        ],
      ),
    );
  });

  it('refuses a committed new screen on a branch with no spec at all', () => {
    const world = fakeWorld({ committedScreens: `${SCREEN}\n` });

    expect(mockupBeforeNewScreen.run(EDIT, world).kind).toBe('refuse');
  });

  it.each([
    'Mockups: https://claude.ai/artifact/UCeowKYcSsWaAYuym7Vv3d',
    'Mockups: https://claude.ai/code/artifact/0f1e',
    'Mockups: [direction A](./mockups.html)',
  ])('passes once a committed or written spec links a mockup, as in %j', (line) => {
    const committed = fakeWorld({
      committedScreens: `${SCREEN}\n`,
      committedSpecs: `${SPEC}\n`,
      specText: `# Spec\n\n${line}\n`,
    });
    const written = fakeWorld({
      untrackedScreens: `${SCREEN}\n`,
      untrackedSpecs: `${SPEC}\n`,
      specText: line,
    });

    expect(mockupBeforeNewScreen.run(EDIT, committed)).toBe(PASS);
    expect(mockupBeforeNewScreen.run(EDIT, written)).toBe(PASS);
  });

  it('does not take a link with a space or a non-HTML file for a mockup', () => {
    for (const line of ['[a](./a b.html)', '[a](./notes.md)', 'claude.ai/artifacts/x']) {
      const world = fakeWorld({
        untrackedScreens: `${SCREEN}\n`,
        untrackedSpecs: `${SPEC}\n`,
        specText: line,
      });
      expect(mockupBeforeNewScreen.run(EDIT, world).kind).toBe('refuse');
    }
  });

  it('refuses when the spec cannot be read', () => {
    const world = fakeWorld({ untrackedScreens: `${SCREEN}\n`, untrackedSpecs: `${SPEC}\n` });

    expect(mockupBeforeNewScreen.run(EDIT, world).kind).toBe('refuse');
  });
});
