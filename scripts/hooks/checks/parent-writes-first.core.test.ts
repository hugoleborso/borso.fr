import { describe, expect, it } from 'vitest';
import type { HookInput, HookWorld } from '../check.core.ts';
import { parentWritesFirst } from './parent-writes-first.core.ts';

const row = (timestamp: string, text: string, rest: object = {}): string =>
  JSON.stringify({ type: 'user', message: { content: text }, timestamp, ...rest });
const letter = (from: string): string => `<cross-session-message from-session="session_${from}">`;

const RECORD = row(
  '2026-12-27T19:00:00Z',
  JSON.stringify({ id: 'session_Own', parent_session_id: 'session_Parent' }),
);
const TOP_LEVEL = row(
  '2026-12-27T19:00:00Z',
  '{"id":"session_Own","title":"t"},{"id":"session_Other","parent_session_id":"session_Parent"}',
);
const NOW = row('2026-12-27T21:00:00Z', 'go on');

function judge(target: unknown, lines: readonly string[] | null, own?: string) {
  const input: HookInput = {
    hook_event_name: 'PreToolUse',
    tool_name: 'mcp__claude-code-remote__send_message',
    ...(target === undefined ? {} : { tool_input: { session_id: target, message: 'Done.' } }),
    transcript_path: '/transcript.jsonl',
  };
  const world: HookWorld = {
    projectDirectory: '/repository',
    readEnvironment: (name) => (name === 'CLAUDE_CODE_REMOTE_SESSION_ID' ? own : undefined),
    readText: (path) => (path === '/transcript.jsonl' && lines ? lines.join('\n') : null),
    run: () => ({ status: 0, stdout: '', stderr: '' }),
  };
  return parentWritesFirst.run(input, world);
}

const OWN = 'cse_Own';

// @FollowsBlueprint test-pure-unit
describe('parentWritesFirst', () => {
  it('fires on the message to another session alone', () => {
    expect(parentWritesFirst.tools?.test('mcp__claude-code-remote__send_message')).toBe(true);
    expect(parentWritesFirst.tools?.test('xmcp__claude-code-remote__send_message')).toBe(false);
    expect(parentWritesFirst.tools?.test('mcp__claude-code-remote__send_messages')).toBe(false);
  });

  it.each(['@parent', 'session_Parent', 'cse_Parent'])('refuses an unasked message to %s', (id) => {
    expect(judge(id, [RECORD, NOW], OWN)).toEqual({
      kind: 'refuse',
      rule: 'parent-writes-first',
      summary: 'wrote unasked to the session that started this one',
      lines: [
        '[parent-writes-first] refused: the session that started this one has not written to it in the last hour, and the operator wants no other message back.',
        '[parent-writes-first] Tell the operator here instead.',
      ],
    });
  });

  it.each([
    ['an hour ago', '2026-12-27T20:00:00Z', 'pass'],
    ['more than an hour ago', '2026-12-27T19:59:59Z', 'refuse'],
  ])('answers a parent that wrote %s: %s, %s', (_case, time, kind) => {
    const lines = [RECORD, row(time, letter('Parent')), NOW, '{"type":"data"}'];
    expect(judge('@parent', lines, OWN).kind).toBe(kind);
    expect(judge('session_Parent', lines, OWN).kind).toBe(kind);
  });

  it('counts a message read from the notifications, and none quoted by another tool', () => {
    const result = { toolUseResult: 'text' };
    const read = row('2026-12-27T20:30:00Z', letter('Parent'), { ...result, notificationsRead: 1 });
    const quoted = row('2026-12-27T20:30:00Z', letter('Parent'), result);
    const typed = row('2026-12-27T20:30:00Z', letter('Parent'), { type: 'assistant' });
    expect(judge('@parent', [RECORD, read, NOW], OWN).kind).toBe('pass');
    expect(judge('@parent', [RECORD, quoted, NOW], OWN).kind).toBe('refuse');
    expect(judge('@parent', [RECORD, typed, NOW], OWN).kind).toBe('refuse');
  });

  it('still refuses when another session has written', () => {
    const lines = [RECORD, row('2026-12-27T20:30:00Z', letter('Child')), NOW];
    expect(judge('@parent', lines, OWN).kind).toBe('refuse');
  });

  it('finds the parent in a later record when the first names none', () => {
    expect(judge('@parent', [TOP_LEVEL, RECORD, NOW], OWN).kind).toBe('refuse');
  });

  it('asks which session started this one before the first message', () => {
    expect(judge('session_Parent', [NOW], OWN)).toEqual({
      kind: 'refuse',
      rule: 'parent-writes-first',
      summary: 'wrote to a session before knowing which one started this one',
      lines: [
        '[parent-writes-first] refused: call get_session with no session_id, which names the session that started this one, then send again.',
      ],
    });
  });

  it.each([
    ['a session this one started', 'session_Child', [RECORD, NOW], OWN],
    ['a call that names no session', undefined, [RECORD, NOW], OWN],
    ['any session from one nobody started', 'session_Parent', [TOP_LEVEL, NOW], OWN],
    ['the parent nobody has', '@parent', [TOP_LEVEL, NOW], OWN],
    ['any session outside the cloud', '@parent', [RECORD, NOW], undefined],
    ['any session when the transcript cannot be read', '@parent', null, OWN],
  ])('leaves alone %s', (_case, target, lines, own) => {
    expect(judge(target, lines, own)).toEqual({ kind: 'pass' });
  });
});
