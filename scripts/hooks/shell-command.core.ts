// @FollowsBlueprint utils-pure-module
import { forEachChild, parse } from 'unbash';
import type { Command, DoubleQuotedChild, HereDoc, SyntaxNode, WordPart } from 'unbash';

export interface SimpleCommand {
  readonly name: string;
  readonly args: readonly string[];
}

export interface ShellWord {
  readonly value: string;
  readonly isExpanded: boolean;
}

export interface ShellCall {
  readonly name: string;
  readonly words: readonly ShellWord[];
  readonly stdin: string | null;
}

interface TextEdit {
  readonly start: number;
  readonly end: number;
}

const LONE_URL = /^https?:\/\/[^\s'"]+$/u;
const LITERAL_PART_TYPES: ReadonlySet<string> = new Set(['Literal', 'SingleQuoted', 'AnsiCQuoted']);

function visitAll(node: SyntaxNode, visit: (node: SyntaxNode) => void): void {
  visit(node);
  forEachChild(node, (child) => visitAll(child, visit));
}

function isLiteralPart(part: WordPart | DoubleQuotedChild): boolean {
  if (part.type === 'DoubleQuoted') return part.parts.every(isLiteralPart);
  return LITERAL_PART_TYPES.has(part.type);
}

function readWord(argument: Command['args'][number]): ShellWord {
  if (argument.type !== 'Word') return { value: argument.text, isExpanded: true };
  return { value: argument.value, isExpanded: !(argument.parts ?? []).every(isLiteralPart) };
}

function readHereDocument(node: Command): string | null {
  return (
    node.redirects.find((redirect): redirect is HereDoc => redirect.type === 'HereDoc')?.body
      .text ?? null
  );
}

const OPTIONS_TAKING_A_VALUE_BY_WRAPPER: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ['timeout', new Set(['-k', '-s'])],
  ['env', new Set(['-u', '-C'])],
  ['nice', new Set(['-n'])],
  ['nohup', new Set<string>()],
]);
const WORD_BEFORE_THE_WRAPPED_COMMAND = /^(?:-|[A-Za-z_]\w*=|\d)/u;

function readWrappedCall(call: ShellCall): ShellCall | null {
  const optionsTakingAValue = OPTIONS_TAKING_A_VALUE_BY_WRAPPER.get(call.name);
  if (optionsTakingAValue === undefined) return null;
  let isOptionValue = false;
  const nameIndex = call.words.findIndex(({ value }) => {
    if (isOptionValue) {
      isOptionValue = false;
      return false;
    }
    isOptionValue = optionsTakingAValue.has(value);
    return !WORD_BEFORE_THE_WRAPPED_COMMAND.test(value);
  });
  const name = call.words[nameIndex];
  if (name === undefined) return null;
  return { name: name.value, words: call.words.slice(nameIndex + 1), stdin: call.stdin };
}

function withWrappedCalls(call: ShellCall): ShellCall[] {
  const wrapped = readWrappedCall(call);
  return wrapped === null ? [call] : [call, ...withWrappedCalls(wrapped)];
}

export function listShellCalls(command: string): ShellCall[] {
  const calls: ShellCall[] = [];
  visitAll(parse(command), (node) => {
    if (node.type !== 'Command' || node.name === undefined) return;
    calls.push(
      ...withWrappedCalls({
        name: node.name.value,
        words: node.args.map(readWord),
        stdin: readHereDocument(node),
      }),
    );
  });
  return calls;
}

export function listSimpleCommands(command: string): SimpleCommand[] {
  return listShellCalls(command).map(({ name, words }) => ({
    name,
    args: words.map(({ value }) => value),
  }));
}

function selectHereDocEdit(hereDoc: HereDoc, command: string): TextEdit {
  const bodyEnd = hereDoc.closing?.end ?? hereDoc.body.end;
  const isFollowedByNewline = command[bodyEnd] === '\n';
  return {
    start: hereDoc.body.pos,
    end: isFollowedByNewline ? bodyEnd + 1 : bodyEnd,
  };
}

function selectQuotedEdit(start: number, end: number, command: string): TextEdit | null {
  const isClosed = end - start > 1 && command[end - 1] === command[start];
  const body = command.slice(start + 1, end - 1);
  if (!isClosed || LONE_URL.test(body)) return null;
  return { start: start + 1, end: end - 1 };
}

function collectEdits(command: string, isStrippingQuotes: boolean): TextEdit[] {
  const edits: TextEdit[] = [];
  visitAll(parse(command), (node) => {
    if (node.type === 'HereDoc') {
      edits.push({ start: node.pos, end: node.end });
      edits.push(selectHereDocEdit(node, command));
    }
    if (isStrippingQuotes && (node.type === 'SingleQuoted' || node.type === 'DoubleQuoted')) {
      const edit = selectQuotedEdit(node.pos, node.end, command);
      if (edit !== null) edits.push(edit);
    }
  });
  return edits;
}

function dropNestedEdits(edits: readonly TextEdit[]): TextEdit[] {
  const sorted = [...edits].sort((first, second) => first.start - second.start);
  const kept: TextEdit[] = [];
  for (const edit of sorted) {
    const previous = kept.at(-1);
    if (previous !== undefined && edit.start < previous.end) continue;
    kept.push(edit);
  }
  return kept;
}

function applyEdits(command: string, edits: readonly TextEdit[]): string {
  let result = '';
  let cursor = 0;
  for (const edit of dropNestedEdits(edits)) {
    result += command.slice(cursor, edit.start);
    cursor = edit.end;
  }
  return result + command.slice(cursor);
}

export function stripStringBodies(command: string): string {
  return applyEdits(command, collectEdits(command, true));
}

export function stripHeredocBodies(command: string): string {
  return applyEdits(command, collectEdits(command, false));
}
