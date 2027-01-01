import { describe, expect, it } from 'vitest';
import {
  listToolCalls,
  NotATranscript,
  readBlocks,
  readOfferedTools,
  readRows,
} from './transcript.core.ts';

const row = (...content: readonly unknown[]): Record<string, unknown> => ({ message: { content } });

// @FollowsBlueprint test-pure-unit
describe('a session transcript', () => {
  it('reads one row a line, whatever the line ends with', () => {
    expect(readRows('{"a":1}\r\n\n  \n  {"b":2}\r{"c":3}\n')).toEqual([
      { a: 1 },
      { b: 2 },
      { c: 3 },
    ]);
    expect(() => readRows('{"a":1}\n[1]')).toThrow(NotATranscript);
  });

  it('refuses a message or a content of an unknown shape', () => {
    expect(() => readBlocks({ message: 1 })).toThrow(NotATranscript);
    expect(() => readBlocks({ message: { content: 1 } })).toThrow(NotATranscript);
    expect(readBlocks({})).toEqual([]);
    expect(readBlocks({ message: { content: 'a prompt typed as text' } })).toEqual([]);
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
      { name: 'Bash', input: { a: 1 }, answer: '""', hasFailed: false },
      { name: 'Read', input: {}, answer: '""', hasFailed: false },
    ]);
  });

  it('gives each call its answer, marks the one that failed, and leaves one still running empty', () => {
    const rows = [
      row({ type: 'tool_use', id: 'a', name: 'A' }, { type: 'tool_use', id: 'b', name: 'B' }),
      row({ type: 'tool_use', id: 'c', name: 'C' }),
      row({ type: 'tool_result', tool_use_id: 'a', is_error: false, content: 'done' }),
      row({ type: 'tool_result', tool_use_id: 'b', is_error: true, content: [{ text: 'no' }] }),
      row({ type: 'web_search_tool_result', tool_use_id: 'a', is_error: true, content: 'other' }),
    ];

    expect(listToolCalls(rows).map(({ answer, hasFailed }) => [answer, hasFailed])).toEqual([
      ['"done"', false],
      ['[{"text":"no"}]', true],
      ['""', false],
    ]);
  });
});

function list(type: string, fields: object): string {
  return JSON.stringify({ type: 'attachment', attachment: { type, ...fields } });
}

function direct(...names: readonly string[]): string {
  return list('prompt_snapshot', { tools: names.map((name) => ({ name })) });
}

function added(names: readonly unknown[], fields: object = {}): string {
  return list('deferred_tools_delta', { addedNames: names, ...fields });
}

function readConnectionState(...pending: readonly (readonly string[])[]): boolean | undefined {
  const lists = pending.map((servers) => added([], { pendingMcpServers: servers }));
  return readOfferedTools([direct('Bash'), ...lists, added([])].join('\n'))?.isStillConnecting;
}

describe('the tools a transcript says the session was offered', () => {
  it('joins the tools sent with the prompt, added later and loaded by a search', () => {
    const transcript = [
      list('prompt_snapshot', { leadingTools: ['Leading'] }),
      direct('Bash', 'ToolSearch'),
      '{"type":"user","message":{"content":"x"}}',
      added(['WebFetch', 4]),
      list('deferred_tools_record', { entries: [{ name: 'TaskStop' }, {}] }),
    ].join('\r\n');

    expect(readOfferedTools(transcript)).toEqual({
      names: new Set(['Bash', 'ToolSearch', 'WebFetch', 'TaskStop']),
      isStillConnecting: false,
    });
  });

  it('keeps a tool the application took back, because the hook could act while it was there', () => {
    const transcript = [direct('Bash'), added(['A']), added([], { removedNames: ['A'] })];

    expect(readOfferedTools(transcript.join('\n'))?.names.has('A')).toBe(true);
  });

  it.each([
    ['nothing', ''],
    ['no prompt snapshot', added(['WebFetch'])],
    ['a snapshot of another shape', list('prompt_snapshot', { tools: { Bash: {} } })],
    ['a search tool and nothing it could find', direct('Bash', 'ToolSearch')],
    ['a tool list that is not an attachment', '{"type":"prompt_snapshot","tools":["Bash"]}'],
    ['a row that is no object', '[{"type":"prompt_snapshot"}]'],
  ])('reads no list in %s', (_shape, transcript) => {
    expect(readOfferedTools(transcript)).toBeNull();
  });

  it('parses no other row, so a long session costs little', () => {
    expect(readOfferedTools(`${direct('Bash')}\nnot json`)?.names).toEqual(new Set(['Bash']));
  });

  it('says a server still connects, by the last list that tells', () => {
    expect(readConnectionState(['Slack'])).toBe(true);
    expect(readConnectionState(['Slack'], [])).toBe(false);
  });
});
