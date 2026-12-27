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
  // Stryker disable next-line ArrayDeclaration: equivalent mutant, because the only caller skips every block that is not a dict, so a placeholder string block changes nothing.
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
}

export function listToolCalls(rows: readonly Row[]): ToolCall[] {
  return rows.flatMap((row) =>
    readBlocks(row).flatMap((block) => {
      if (!isRecord(block) || block['type'] !== 'tool_use') return [];
      const input = block['input'];
      return [{ name: String(block['name']), input: isRecord(input) ? input : {} }];
    }),
  );
}
