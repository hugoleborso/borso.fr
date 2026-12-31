// @FollowsBlueprint utils-pure-module
import { isRecord } from './check.core.ts';

export type Row = Readonly<Record<string, unknown>>;

const LINE_BREAK = /\r\n|\r|\n/u;

export class NotATranscript extends Error {}

export function readMessage(row: Row): Row {
  if (!('message' in row)) return {};
  const message = row['message'];
  if (!isRecord(message)) throw new NotATranscript();
  return message;
}

export function readBlocks(row: Row): readonly unknown[] {
  const content = readMessage(row)['content'];
  if (Array.isArray(content)) return content;
  // Stryker disable next-line ArrayDeclaration: equivalent mutant, because each caller skips every block that is not a dict, so a placeholder string block changes nothing.
  if (content === undefined || typeof content === 'string' || isRecord(content)) return [];
  throw new NotATranscript();
}

export function readRows(transcript: string): Row[] {
  const rows = transcript
    .split(LINE_BREAK)
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .map((line): unknown => JSON.parse(line));
  if (!rows.every(isRecord)) throw new NotATranscript();
  return rows;
}

const TOOL_LIST_TYPES = ['prompt_snapshot', 'deferred_tools_delta', 'deferred_tools_record'];
const TOOL_SEARCH = 'ToolSearch';

export interface OfferedTools {
  readonly names: ReadonlySet<string>;
  readonly isStillConnecting: boolean;
}

function readNames(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((entry: unknown) => (isRecord(entry) ? entry['name'] : entry))
    .filter((name) => typeof name === 'string');
}

export function readOfferedTools(transcript: string): OfferedTools | null {
  const lists = transcript
    .split(LINE_BREAK)
    .filter((line) => TOOL_LIST_TYPES.some((type) => line.includes(`"${type}"`)))
    .map((line): unknown => JSON.parse(line))
    .map((row) => (isRecord(row) ? row['attachment'] : null))
    .filter(isRecord);
  const direct = lists.flatMap((list) => readNames(list['tools']));
  const searchable = lists.flatMap((list) => [
    ...readNames(list['addedNames']),
    ...readNames(list['entries']),
  ]);
  if (direct.length === 0) return null;
  if (direct.includes(TOOL_SEARCH) && searchable.length === 0) return null;
  const pending = lists.map((list) => list['pendingMcpServers']).findLast(Array.isArray);
  return {
    names: new Set([...direct, ...searchable]),
    isStillConnecting: pending !== undefined && pending.length > 0,
  };
}

export interface ToolCall {
  readonly name: string;
  readonly input: Row;
  readonly answer: string;
  readonly hasFailed: boolean;
}

export function listToolCalls(rows: readonly Row[]): ToolCall[] {
  const blocks = rows.flatMap(readBlocks).filter(isRecord);
  const answers = new Map(
    blocks
      .filter((block) => block['type'] === 'tool_result')
      .map((block) => [block['tool_use_id'], block]),
  );
  return blocks
    .filter((block) => block['type'] === 'tool_use')
    .map(({ id, name, input }) => ({
      name: String(name),
      input: isRecord(input) ? input : {},
      answer: JSON.stringify(answers.get(id)?.['content'] ?? ''),
      hasFailed: answers.get(id)?.['is_error'] === true,
    }));
}
