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

function createSession(prompt: unknown): HookInput {
  return {
    hook_event_name: 'PreToolUse',
    tool_name: 'mcp__claude-code-remote__create_session',
    tool_input: { prompt },
  };
}

const SWEEP_PROMPT = 'Run the after-task-kaizen skill on merged PR #532 (hugoleborso/borso.fr).';

// @FollowsBlueprint test-pure-unit
describe('kaizenSweepIsSeeded', () => {
  it('fires only on create_session', () => {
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
        '[kaizen-sweep-is-seeded] Cut claude/lessons-from-pr-532 from origin/main, write the output of node_modules/.bin/tsx scripts/kaizen/operator-messages.ts to docs/features/meta/lessons-from-pr-532/operator-messages.md, commit, push, then start the session on that branch.',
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

  it('reads the number from "pull request #N" too', () => {
    const { world, calls } = worldAnswering(1, 1);
    kaizenSweepIsSeeded.run(createSession('/after-task-kaizen on pull request #77'), world);
    expect(calls).toEqual(['git fetch -q origin claude/lessons-from-pr-77']);
  });
});
