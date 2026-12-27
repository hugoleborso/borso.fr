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

export interface ToolCall {
  readonly name: string;
  readonly input: Row;
  readonly hasFailed: boolean;
}

export function listToolCalls(rows: readonly Row[]): ToolCall[] {
  const blocks = rows.flatMap(readBlocks).filter(isRecord);
  const failed = new Set(
    blocks.filter((block) => block['is_error'] === true).map((block) => block['tool_use_id']),
  );
  return blocks
    .filter((block) => block['type'] === 'tool_use')
    .map(({ id, name, input }) => ({
      name: String(name),
      input: isRecord(input) ? input : {},
      hasFailed: failed.has(id),
    }));
}
