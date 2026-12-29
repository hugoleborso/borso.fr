import { describe, expect, it } from 'vitest';
import { listToolCalls, NotATranscript, readBlocks, readRows } from './transcript.core.ts';

const row = (...content: readonly unknown[]): Record<string, unknown> => ({ message: { content } });

// @FollowsBlueprint test-pure-unit
describe('a session transcript', () => {
  it('reads one row a line, whatever the line ends with', () => {
    expect(readRows('{"a":1}\r\n\n  {"b":2}\r{"c":3}\n')).toEqual([{ a: 1 }, { b: 2 }, { c: 3 }]);
    expect(() => readRows('[1]')).toThrow(NotATranscript);
  });

  it('refuses a message or a content of an unknown shape', () => {
    expect(() => readBlocks({ message: 1 })).toThrow(NotATranscript);
    expect(() => readBlocks({ message: { content: 1 } })).toThrow(NotATranscript);
    expect(readBlocks({})).toEqual([]);
  });

  it('lists the tool calls in order, and nothing else', () => {
    const rows = [
      row(
        'text',
        null,
        { type: 'text', name: 'x' },
        { type: 'tool_use', name: 'Bash', input: { a: 1 } },
      ),
      row({ type: 'tool_result' }, { type: 'tool_use', name: 'Read', input: 'none' }),
    ];

    expect(listToolCalls(rows)).toEqual([
      { name: 'Bash', input: { a: 1 }, hasFailed: false },
      { name: 'Read', input: {}, hasFailed: false },
    ]);
  });

  it('marks the call whose result is an error', () => {
    const rows = [
      row({ type: 'tool_use', id: 'a', name: 'A' }, { type: 'tool_use', id: 'b', name: 'B' }),
      row({ type: 'tool_result', tool_use_id: 'a', is_error: false }),
      row({ type: 'tool_result', tool_use_id: 'b', is_error: true }),
    ];

    expect(listToolCalls(rows).map(({ hasFailed }) => hasFailed)).toEqual([false, true]);
  });
});
