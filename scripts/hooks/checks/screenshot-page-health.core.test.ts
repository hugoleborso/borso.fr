import { describe, expect, it } from 'vitest';
import { type CommandResult, type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { screenshotPageHealth } from './screenshot-page-health.core.ts';

const PAGE_HEALTH = '/repository/scripts/browser/page-health.sh';
const BROKEN = '[page-health] FAIL the page threw:\nTypeError: x';

interface Run {
  readonly command: string;
  readonly args: readonly string[];
}

function createWorld(result: CommandResult): { world: HookWorld; runs: Run[] } {
  const runs: Run[] = [];
  const world: HookWorld = {
    projectDirectory: '/repository',
    readEnvironment: () => undefined,
    readText: () => null,
    run: (command, args) => {
      runs.push({ command, args });
      return result;
    },
  };
  return { world, runs };
}

function buildInput(command: unknown): HookInput {
  return { hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command } };
}

// @FollowsBlueprint test-pure-unit
describe('screenshotPageHealth', () => {
  it('answers Bash calls only', () => {
    expect(screenshotPageHealth.tools?.test('Bash')).toBe(true);
    expect(screenshotPageHealth.tools?.test('Write')).toBe(false);
  });

  it('checks the page of each screenshot with the flags that chose its session', () => {
    const { world, runs } = createWorld({ status: 0, stdout: '', stderr: '' });
    const command =
      'agent-browser screenshot /tmp/a.png && agent-browser --session phone screenshot /tmp/b.png';
    expect(screenshotPageHealth.run(buildInput(command), world)).toEqual(PASS);
    expect(runs).toEqual([
      { command: PAGE_HEALTH, args: [] },
      { command: PAGE_HEALTH, args: ['--session', 'phone'] },
    ]);
  });

  it('tells the session the page is broken when the check finds a broken image or an error', () => {
    const { world } = createWorld({ status: 1, stdout: `${BROKEN}\n`, stderr: '' });
    expect(
      screenshotPageHealth.run(buildInput('agent-browser screenshot /tmp/a.png'), world),
    ).toEqual({
      kind: 'context',
      text: `[page-health] The page in that screenshot is broken, whatever the picture shows. A validation row this screenshot evidences FAILs, and an implementation slice is not done:\n\n${BROKEN}`,
    });
  });

  it('reports each broken page of a command that took several screenshots', () => {
    const { world } = createWorld({ status: 1, stdout: BROKEN, stderr: '' });
    const command = 'agent-browser screenshot /tmp/a.png; agent-browser screenshot /tmp/b.png';
    expect(screenshotPageHealth.run(buildInput(command), world)).toMatchObject({
      text: expect.stringContaining(`${BROKEN}\n${BROKEN}`),
    });
  });

  it('runs nothing for a call that carries no input', () => {
    const { world, runs } = createWorld({ status: 1, stdout: BROKEN, stderr: '' });
    expect(
      screenshotPageHealth.run({ hook_event_name: 'PostToolUse', tool_name: 'Bash' }, world),
    ).toEqual(PASS);
    expect(runs).toEqual([]);
  });

  it('stays quiet when the check itself could not run, since that says nothing about the page', () => {
    const { world } = createWorld({ status: 2, stdout: 'scan did not run', stderr: '' });
    expect(
      screenshotPageHealth.run(buildInput('agent-browser screenshot /tmp/a.png'), world),
    ).toEqual(PASS);
  });

  it.each([
    ['another agent-browser command', 'agent-browser open http://localhost:5173/'],
    ['another tool given a screenshot word', 'echo screenshot'],
    ['no command', undefined],
  ])('runs nothing for %s', (_shape, command) => {
    const { world, runs } = createWorld({ status: 1, stdout: BROKEN, stderr: '' });
    expect(screenshotPageHealth.run(buildInput(command), world)).toEqual(PASS);
    expect(runs).toEqual([]);
  });
});
