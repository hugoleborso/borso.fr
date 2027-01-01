// @FollowsBlueprint utils-pure-module
import { posix } from 'node:path';
import { forEachChild, parse } from 'unbash';
import type { Command, DoubleQuotedChild, HereDoc, SyntaxNode, WordPart } from 'unbash';

export interface ShellWord {
  readonly value: string;
  readonly isExpanded: boolean;
}

export interface ShellCall {
  readonly name: string;
  readonly words: readonly ShellWord[];
  readonly stdin: string | null;
  readonly output: ShellWord | null;
  readonly directory: string;
}

interface TextEdit {
  readonly start: number;
  readonly end: number;
}

const LONE_URL = /^https?:\/\/[^\s'"]+$/u;

function visitAll(node: SyntaxNode, visit: (node: SyntaxNode) => void): void {
  visit(node);
  forEachChild(node, (child) => visitAll(child, visit));
}

type Bindings = ReadonlyMap<string, string>;
type Part = WordPart | DoubleQuotedChild;

function readPartValue(part: Part, bindings: Bindings): string | undefined {
  if (part.type === 'DoubleQuoted') return joinPartValues(part.parts, bindings);
  const isLiteral =
    part.type === 'Literal' || part.type === 'SingleQuoted' || part.type === 'AnsiCQuoted';
  return isLiteral ? part.value : bindings.get(part.text);
}

function joinPartValues(parts: readonly Part[], bindings: Bindings): string | undefined {
  const values = parts.map((part) => readPartValue(part, bindings));
  return values.includes(undefined) ? undefined : values.join('');
}

function readWord(argument: Command['args'][number], bindings: Bindings): ShellWord {
  if (argument.type !== 'Word') return { value: argument.text, isExpanded: true };
  const resolved =
    argument.parts === undefined ? argument.value : joinPartValues(argument.parts, bindings);
  return { value: resolved ?? argument.value, isExpanded: resolved === undefined };
}

function bindAssignments(node: Command, bindings: Map<string, string>): void {
  for (const assignment of node.prefix) {
    if (assignment.type !== 'Assignment') continue;
    // Stryker disable next-line ConditionalExpression: equivalent mutant, because readWord reads any node that is not a word as expanded.
    const word = assignment.value.type === 'Word' ? readWord(assignment.value, bindings) : null;
    for (const expansion of [`$${assignment.name}`, `\${${assignment.name}}`]) {
      if (word === null || word.isExpanded) bindings.delete(expansion);
      else bindings.set(expansion, word.value);
    }
  }
}

function readHereDocument(node: Command): string | null {
  return (
    node.redirects.find((redirect): redirect is HereDoc => redirect.type === 'HereDoc')?.body
      .text ?? null
  );
}

function readOutputFile(node: Command, bindings: Bindings): ShellWord | null {
  for (const redirect of node.redirects) {
    // Stryker disable next-line ConditionalExpression: equivalent mutant, because only a Redirect node carries an operator, so the type test changes no outcome and exists for the compiler.
    if (redirect.type !== 'Redirect' || redirect.operator !== '>' || redirect.descriptor) continue;
    if (redirect.target !== undefined) return readWord(redirect.target, bindings);
  }
  return null;
}

const WRAPPERS: ReadonlySet<string> = new Set(['timeout', 'env', 'nice', 'nohup']);
const WORD_BEFORE_THE_WRAPPED_COMMAND = /^(?:-|[A-Za-z_]\w*=|\d)/u;

function readWrappedCall({ name, words, ...rest }: ShellCall): ShellCall | null {
  const nameIndex = words.findIndex(({ value }) => !WORD_BEFORE_THE_WRAPPED_COMMAND.test(value));
  const wrapped = words[nameIndex];
  if (!WRAPPERS.has(name) || wrapped === undefined) return null;
  return { name: wrapped.value, words: words.slice(nameIndex + 1), ...rest };
}

function withWrappedCalls(call: ShellCall): ShellCall[] {
  const wrapped = readWrappedCall(call);
  return wrapped === null ? [call] : [call, ...withWrappedCalls(wrapped)];
}

function followDirectoryChange(name: string, words: readonly ShellWord[], from: string): string {
  const target = words.find(({ value }) => !value.startsWith('-'));
  if (name !== 'cd' || target === undefined) return from;
  const isReadable = !target.isExpanded && !target.value.startsWith('~');
  return isReadable ? posix.resolve(from, target.value) : from;
}

const OWN_SHELL_NODES: ReadonlySet<string> = new Set([
  'Subshell',
  'CommandExpansion',
  'ProcessSubstitution',
  'Pipeline',
]);

function isRunInItsOwnShell(node: SyntaxNode): boolean {
  return OWN_SHELL_NODES.has(node.type) || ('background' in node && node.background === true);
}

export function listShellCalls(command: string, startDirectory = '/'): ShellCall[] {
  const calls: ShellCall[] = [];
  const bindings = new Map<string, string>();
  let directory = startDirectory;
  const visit = (node: SyntaxNode): void => {
    if (node.type === 'Command' && node.name === undefined) bindAssignments(node, bindings);
    if (node.type === 'Command' && node.name !== undefined) {
      const words = node.args.map((argument) => readWord(argument, bindings));
      directory = followDirectoryChange(node.name.value, words, directory);
      calls.push(
        ...withWrappedCalls({
          name: node.name.value,
          words,
          stdin: readHereDocument(node),
          output: readOutputFile(node, bindings),
          directory,
        }),
      );
    }
    const outside = directory;
    forEachChild(node, visit);
    if (isRunInItsOwnShell(node)) directory = outside;
  };
  visit(parse(command));
  return calls;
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

export interface CommandSpan {
  readonly start: number;
  readonly end: number;
  readonly words: readonly string[];
}

export function listCommandSpans(command: string): CommandSpan[] {
  const spans: CommandSpan[] = [];
  visitAll(parse(command), (node) => {
    if (node.type !== 'Command' || node.name === undefined) return;
    const words = [node.name.text, ...node.args.map((argument) => argument.text)];
    spans.push({ start: node.pos, end: node.end, words });
  });
  return spans;
}

export function stripStringBodies(command: string): string {
  return applyEdits(command, collectEdits(command, true));
}

export function stripHeredocBodies(command: string): string {
  return applyEdits(command, collectEdits(command, false));
}
