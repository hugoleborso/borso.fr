import { describe, expect, it } from 'vitest';
import type { CommandResult, HookInput, HookWorld } from '../check.core.ts';
import { kaizenSweepIsSeeded } from './kaizen-sweep-is-seeded.core.ts';

function worldAnswering(fetchStatus: number, catFileStatus: number) {
  const calls: string[] = [];
  const world: HookWorld = {
    projectDirectory: '/repository',
    readEnvironment: () => undefined,
    readText: () => null,
    run: (command, args): CommandResult => {
      calls.push([command, ...args].join(' '));
      return { status: args[0] === 'fetch' ? fetchStatus : catFileStatus, stdout: '', stderr: '' };
    },
  };
  return { world, calls };
}

const TITLE = 'Kaizen : le plateau qui rétrécit à chaque échange';

function createSession(prompt: unknown, title: unknown = TITLE): HookInput {
  return {
    hook_event_name: 'PreToolUse',
    tool_name: 'mcp__claude-code-remote__create_session',
    tool_input: { prompt, title },
  };
}

function startSession(initiation: string, prompt: unknown): HookInput {
  return {
    hook_event_name: 'PreToolUse',
    tool_name: 'mcp__ccd_session__start_session',
    tool_input: { initiation, prompt },
  };
}

const SWEEP_PROMPT = 'Run the after-task-kaizen skill on merged PR #532 (hugoleborso/borso.fr).';

// @FollowsBlueprint test-pure-unit
describe('kaizenSweepIsSeeded', () => {
  it('fires only on the calls that start a session or end a turn', () => {
    expect(kaizenSweepIsSeeded.tools?.test('mcp__ccd_session__start_session')).toBe(true);
    expect(kaizenSweepIsSeeded.tools?.test('mcp__ccd_turn__wrap_up')).toBe(true);
    expect(kaizenSweepIsSeeded.tools?.test('mcp__ccd_session__start_session_x')).toBe(false);
    expect(kaizenSweepIsSeeded.tools?.test('x_mcp__ccd_session__start_session')).toBe(false);
    expect(kaizenSweepIsSeeded.tools?.test('mcp__claude-code-remote__create_session')).toBe(true);
    expect(kaizenSweepIsSeeded.tools?.test('mcp__claude-code-remote__send_message')).toBe(false);
  });

  it('refuses a sweep whose branch was never pushed, because the new session cannot read the operator messages', () => {
    const { world, calls } = worldAnswering(1, 0);
    expect(kaizenSweepIsSeeded.run(createSession(SWEEP_PROMPT), world)).toEqual({
      kind: 'refuse',
      rule: 'kaizen-sweep-is-seeded',
      summary: 'started a kaizen sweep session its branch does not seed',
      lines: [
        '[kaizen-sweep-is-seeded] refused: origin/claude/lessons-from-pr-532 holds no operator-messages.md, and only this session can read its transcript.',
        '[kaizen-sweep-is-seeded] Cut claude/lessons-from-pr-532 from origin/main, read node_modules/.bin/tsx scripts/kaizen/operator-messages.ts, restate each correction in engineering words with no quote, because the repository is public, in docs/features/meta/lessons-from-pr-532/operator-messages.md, commit, push, then start the session on that branch.',
      ],
    });
    expect(calls).toEqual(['git fetch -q origin claude/lessons-from-pr-532']);
  });

  it('refuses a sweep whose pushed branch lacks the operator messages file', () => {
    const { world, calls } = worldAnswering(0, 1);
    expect(kaizenSweepIsSeeded.run(createSession(SWEEP_PROMPT), world).kind).toBe('refuse');
    expect(calls).toEqual([
      'git fetch -q origin claude/lessons-from-pr-532',
      'git cat-file -e FETCH_HEAD:docs/features/meta/lessons-from-pr-532/operator-messages.md',
    ]);
  });

  it('passes a sweep whose branch holds the operator messages', () => {
    const { world } = worldAnswering(0, 0);
    expect(kaizenSweepIsSeeded.run(createSession(SWEEP_PROMPT), world)).toEqual({ kind: 'pass' });
  });

  it('passes a session that names no sweep, or a sweep with no pull request number', () => {
    const { world, calls } = worldAnswering(1, 1);
    expect(kaizenSweepIsSeeded.run(createSession('Fix PR #12 CI'), world)).toEqual({
      kind: 'pass',
    });
    expect(kaizenSweepIsSeeded.run(createSession('Run after-task-kaizen now'), world)).toEqual({
      kind: 'pass',
    });
    expect(kaizenSweepIsSeeded.run(createSession(undefined), world)).toEqual({ kind: 'pass' });
    expect(calls).toEqual([]);
  });

  it('passes a call with no input, or a prompt that is not text even when it would read as a sweep', () => {
    const { world, calls } = worldAnswering(1, 1);
    const noInput: HookInput = {
      hook_event_name: 'PreToolUse',
      tool_name: 'mcp__claude-code-remote__create_session',
    };
    expect(kaizenSweepIsSeeded.run(noInput, world)).toEqual({ kind: 'pass' });
    expect(kaizenSweepIsSeeded.run(createSession([SWEEP_PROMPT]), world)).toEqual({
      kind: 'pass',
    });
    expect(calls).toEqual([]);
  });

  it('refuses the card the desktop app draws, as the sweep of PR #546 waited on', () => {
    const { world, calls } = worldAnswering(1, 1);
    expect(kaizenSweepIsSeeded.run(startSession('own_initiative', SWEEP_PROMPT), world)).toEqual({
      kind: 'refuse',
      rule: 'kaizen-sweep-is-seeded',
      summary: 'put a kaizen sweep on a card the operator has to click',
      lines: [
        '[kaizen-sweep-is-seeded] refused: own_initiative waits for a click, and the operator ordered on 2026-12-14 that a due sweep starts unasked.',
        '[kaizen-sweep-is-seeded] Call it again with initiation user_asked. If the app refuses that because an event began this turn, call it in the next turn the operator starts.',
      ],
    });
    expect(calls).toEqual([]);
  });

  it.each([
    ['a sweep started outright', startSession('user_asked', SWEEP_PROMPT)],
    ['a card for other work', startSession('own_initiative', 'Fix the login message')],
    ['a card with no prompt', startSession('own_initiative', undefined)],
    ['a call with no input', { ...startSession('', ''), tool_input: undefined }],
  ])('passes %s from the desktop app without reading git', (_shape, input) => {
    const { world, calls } = worldAnswering(1, 1);
    expect(kaizenSweepIsSeeded.run(input, world)).toEqual({ kind: 'pass' });
    expect(calls).toEqual([]);
  });

  it.each([
    ['Je lance le kaizen de la pull request 576 ici ?', 'refuse'],
    ['Kaizen now?', 'refuse'],
    ['Je fusionne la pull request 576 ?', 'pass'],
    ['Je fusionne la pull request du kaizen ?', 'pass'],
    ['Merge the kaizen pull request?', 'pass'],
    ['Le kaizen de la pull request fusionnée ?', 'refuse'],
    ['Kaizen of the merged pull request?', 'refuse'],
    [undefined, 'pass'],
  ])('answers the end-of-turn question « %s » with %s', (ask, kind) => {
    const { world, calls } = worldAnswering(1, 1);
    const box = { hook_event_name: 'PreToolUse', tool_name: 'mcp__ccd_turn__wrap_up' } as const;
    const recap = 'Le kaizen tourne.';
    expect(kaizenSweepIsSeeded.run({ ...box, tool_input: { recap, ask } }, world).kind).toBe(kind);
    expect(kaizenSweepIsSeeded.run(box, world)).toEqual({ kind: 'pass' });
    expect(calls).toEqual([]);
  });

  it('names the order and what to do instead of asking', () => {
    const { world } = worldAnswering(1, 1);
    const input: HookInput = {
      hook_event_name: 'PreToolUse',
      tool_name: 'mcp__ccd_turn__wrap_up',
      tool_input: { ask: 'Je lance le kaizen ?' },
    };
    expect(kaizenSweepIsSeeded.run(input, world)).toEqual({
      kind: 'refuse',
      rule: 'kaizen-sweep-is-seeded',
      summary: 'asked the operator whether to run a kaizen sweep',
      lines: [
        '[kaizen-sweep-is-seeded] refused: the operator ordered on 2026-12-14 that a due sweep starts unasked, and complained of this question on 2026-12-24.',
        "[kaizen-sweep-is-seeded] Decide by /after-task-kaizen's When to invoke. Start the sweep in its own session, then send the box without the question.",
      ],
    });
  });

  it.each([
    ['Kaizen PR 603'],
    ['Kaizen: PR #596'],
    ['Kaizen : leçons de la PR #604'],
    ['Kaizen : ce que la pull request a appris'],
    ['Kaizen : what the lessons say here'],
    ['Kaizen : le retour du 603'],
    ['Kaizen : le plateau'],
    ['Le plateau qui rétrécit à chaque échange'],
    [null],
  ])('refuses the title « %s », which tells the operator no defect', (title) => {
    const { world, calls } = worldAnswering(0, 0);
    expect(kaizenSweepIsSeeded.run(createSession(SWEEP_PROMPT, title), world)).toEqual({
      kind: 'refuse',
      rule: 'kaizen-sweep-is-seeded',
      summary: 'started a kaizen session with a title that names no defect',
      lines: [
        '[kaizen-sweep-is-seeded] refused: the operator reads the title in his list of conversations, and a pull request number tells him nothing.',
        '[kaizen-sweep-is-seeded] Name what went wrong, in French, as he would tell it: « Kaizen : le plateau qui rétrécit à chaque échange ».',
      ],
    });
    expect(calls).toEqual([]);
  });

  it('leaves the title of any other session alone', () => {
    const { world } = worldAnswering(0, 0);
    expect(kaizenSweepIsSeeded.run(createSession('Fix the login', 'PR 12'), world).kind).toBe(
      'pass',
    );
  });

  it('reads the number from "pull request #N" too', () => {
    const { world, calls } = worldAnswering(1, 1);
    kaizenSweepIsSeeded.run(createSession('/after-task-kaizen on pull request #77'), world);
    expect(calls).toEqual(['git fetch -q origin claude/lessons-from-pr-77']);
  });
});
