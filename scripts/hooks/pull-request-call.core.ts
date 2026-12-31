// @FollowsBlueprint utils-pure-module
import { resolve } from 'node:path';
import { type AgentAction, isCallTo, onActions } from './agent-actions.core.ts';
import type { HookInput, HookWorld } from './check.core.ts';
import { listShellCalls, type ShellCall, type ShellWord } from './shell-command.core.ts';
import { selectStartDirectory } from './worked-checkout.core.ts';

export type TextReading = { readonly text: string } | { readonly unreadable: string };

interface PullRequestTarget {
  readonly owner: string;
  readonly repo: string;
}

export type PullRequestCall =
  | (PullRequestTarget & {
      readonly kind: 'create';
      readonly head: string;
      readonly base: string;
      readonly title: TextReading;
      readonly body: TextReading | null;
    })
  | (PullRequestTarget & {
      readonly kind: 'update';
      readonly number: string;
      readonly title: TextReading | null;
      readonly body: TextReading | null;
    })
  | (PullRequestTarget & {
      readonly kind: 'merge';
      readonly number: string;
      readonly expectedSha: string;
    });

type CallKind = PullRequestCall['kind'];
type ReadField = (field: string) => TextReading | null;

interface Option {
  readonly name: string;
  readonly word: ShellWord;
}

interface ParsedArguments {
  readonly options: readonly Option[];
  readonly operands: readonly ShellWord[];
}

interface Located {
  readonly directory: string;
  readonly stdin: string | null;
  readonly world: HookWorld;
}

export const ON_PULL_REQUEST_CALLS = onActions(
  'open a pull request',
  'edit a pull request',
  'merge a pull request',
);

const KIND_BY_ACTION: readonly (readonly [AgentAction, CallKind])[] = [
  ['open a pull request', 'create'],
  ['edit a pull request', 'update'],
  ['merge a pull request', 'merge'],
];
const PORCELAIN_KINDS: ReadonlyMap<string | undefined, CallKind> = new Map([
  ['create', 'create'],
  ['edit', 'update'],
  ['merge', 'merge'],
]);
const API_FLAGS: ReadonlyMap<string, string> = new Map([
  ['-X', 'method'],
  ['--method', 'method'],
  ['-f', 'raw-field'],
  ['--raw-field', 'raw-field'],
  ['-F', 'field'],
  ['--field', 'field'],
  ['--input', 'input'],
]);
const PORCELAIN_FLAGS: ReadonlyMap<string, string> = new Map([
  ['-B', 'base'],
  ['--base', 'base'],
  ['-H', 'head'],
  ['--head', 'head'],
  ['-t', 'title'],
  ['--title', 'title'],
  ['-b', 'body'],
  ['--body', 'body'],
  ['-F', 'body-file'],
  ['--body-file', 'body-file'],
  ['-R', 'repo'],
  ['--repo', 'repo'],
  ['--match-head-commit', 'sha'],
]);
const ENDPOINT =
  /^(?:https?:\/\/[^/]+)?\/?repos\/([^/?]+)\/([^/?]+)\/pulls(?:\/([0-9]+)(\/merge)?)?\/?(?:\?.*)?$/u;
const ENDPOINT_KINDS: ReadonlyMap<string, CallKind> = new Map([
  ['collection POST', 'create'],
  ['number PATCH', 'update'],
  ['merge PUT', 'merge'],
]);
const SELECTED_NUMBER = /(?:^#?|\/pull\/)([0-9]+)(?:[/?#]|$)/u;
const OWNER = '{owner}';
const REPO = '{repo}';
const KAIZEN_MERGE = /(?:^|\/)scripts\/pr\/merge-kaizen\.sh$/u;
const NO_TITLE: TextReading = {
  unreadable:
    'the call names no title, and this hook cannot read the one gh would take from the commits; pass it as --title',
};
const STDIN = '-';
const FILE_PREFIX = '@';
const BODY_CHECKER = /(?:^|\/)check-pr-body\.ts$/u;

function readLiteral(word: ShellWord, label: string): TextReading {
  if (!word.isExpanded) return { text: word.value };
  return {
    unreadable: `${label} is a shell expansion, ${word.value}, which this hook reads before the shell expands it; pass a literal value, or write it to a file in an earlier call and pass the file's literal path`,
  };
}

function readFile(word: ShellWord, label: string, located: Located): TextReading {
  if (word.isExpanded) return readLiteral(word, label);
  if (word.value === STDIN) {
    return located.stdin === null
      ? {
          unreadable: `${label} reads standard input, which this hook sees only as a heredoc on the same command; pass a file's literal path`,
        }
      : { text: located.stdin };
  }
  const content = located.world.readText(resolve(located.directory, word.value));
  if (content !== null) return { text: content };
  return {
    unreadable: `${label} points at a path that is missing, or that an earlier part of this command names: ${word.value}. This hook reads it before the command runs, so write it in an earlier call and post it in a call of its own`,
  };
}

function readText(reading: TextReading | null): string {
  return reading !== null && 'text' in reading ? reading.text : '';
}

function writeAttachedPrefix(flag: string): string {
  return flag.startsWith('--') ? `${flag}=` : flag;
}

function parseArguments(
  words: readonly ShellWord[],
  flags: ReadonlyMap<string, string>,
): ParsedArguments {
  const options: Option[] = [];
  // Stryker disable next-line ArrayDeclaration: equivalent mutant, because a placeholder string has no value, so neither the endpoint nor the number pattern reads it.
  const operands: ShellWord[] = [];
  let pending: string | null = null;
  for (const word of words) {
    if (pending !== null) {
      options.push({ name: pending, word });
      pending = null;
      continue;
    }
    const flag = [...flags].find(
      ([written]) => word.value === written || word.value.startsWith(writeAttachedPrefix(written)),
    );
    if (flag === undefined) {
      operands.push(word);
      continue;
    }
    const [written, name] = flag;
    const value = word.value.slice(writeAttachedPrefix(written).length);
    if (value === '') pending = name;
    else options.push({ name, word: { ...word, value } });
  }
  return { options, operands };
}

function findOption(parsed: ParsedArguments, name: string): ShellWord | undefined {
  return parsed.options.findLast((option) => option.name === name)?.word;
}

function buildCall(
  kind: CallKind,
  target: PullRequestTarget & { readonly number: string },
  readField: ReadField,
): PullRequestCall {
  const { owner, repo, number } = target;
  if (kind === 'create') {
    return {
      kind,
      owner,
      repo,
      head: readText(readField('head')),
      base: readText(readField('base')),
      title: readField('title') ?? NO_TITLE,
      body: readField('body'),
    };
  }
  if (kind === 'update') {
    return { kind, owner, repo, number, title: readField('title'), body: readField('body') };
  }
  return { kind, owner, repo, number, expectedSha: readText(readField('sha')) };
}

function readToolCall(
  kind: CallKind,
  toolInput: Readonly<Record<string, unknown>>,
): PullRequestCall {
  const readString = (field: string, fallback: string): string => {
    const value = toolInput[field];
    return typeof value === 'string' ? value : fallback;
  };
  const pullNumber = toolInput['pullNumber'];
  return buildCall(
    kind,
    {
      owner: readString('owner', OWNER),
      repo: readString('repo', REPO),
      number: typeof pullNumber === 'number' ? String(pullNumber) : readString('pullNumber', ''),
    },
    (field) => {
      const value = toolInput[field];
      return typeof value === 'string' ? { text: value } : null;
    },
  );
}

function readPorcelainCall(
  kind: CallKind,
  words: readonly ShellWord[],
  located: Located,
): PullRequestCall {
  const parsed = parseArguments(words, PORCELAIN_FLAGS);
  const [repo = REPO, owner = OWNER] = (findOption(parsed, 'repo')?.value ?? '')
    .split('/')
    .filter((part) => part !== '')
    .toReversed();
  const number =
    parsed.operands
      .map((word) => SELECTED_NUMBER.exec(word.value)?.[1])
      .find((selected) => selected !== undefined) ?? '';
  return buildCall(kind, { owner, repo, number }, (field) => {
    const bodyFile = field === 'body' ? findOption(parsed, 'body-file') : undefined;
    if (bodyFile !== undefined) return readFile(bodyFile, '--body-file', located);
    const word = findOption(parsed, field);
    return word === undefined ? null : readLiteral(word, `--${field}`);
  });
}

function parseJsonObject(text: string): ReadonlyMap<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed instanceof Object && !Array.isArray(parsed)
      ? new Map(Object.entries(parsed))
      : null;
  } catch {
    return null;
  }
}

function readJsonFields(reading: TextReading): ReadField {
  if ('unreadable' in reading) return () => reading;
  const parsed = parseJsonObject(reading.text);
  if (parsed === null) return () => ({ unreadable: '--input does not hold a JSON object' });
  return (field) => {
    const value = parsed.get(field);
    return typeof value === 'string' ? { text: value } : null;
  };
}

function readFlagFields(parsed: ParsedArguments, located: Located): ReadField {
  return (field) => {
    const option = parsed.options.findLast(({ word }) => word.value.startsWith(`${field}=`));
    if (option === undefined) return null;
    const value = { ...option.word, value: option.word.value.slice(field.length + 1) };
    const label = `the ${field} field`;
    if (option.name === 'field' && value.value.startsWith(FILE_PREFIX)) {
      return readFile({ ...value, value: value.value.slice(FILE_PREFIX.length) }, label, located);
    }
    return readLiteral(value, label);
  };
}

function readApiCall(words: readonly ShellWord[], located: Located): PullRequestCall | null {
  const parsed = parseArguments(words, API_FLAGS);
  const endpoint = parsed.operands
    .map((word) => ENDPOINT.exec(word.value))
    .find((match) => match !== null);
  if (endpoint === undefined) return null;
  const [, owner = OWNER, repo = REPO, number = '', merge] = endpoint;
  const input = findOption(parsed, 'input');
  const method =
    findOption(parsed, 'method')?.value.toUpperCase() ??
    // Stryker disable next-line StringLiteral: equivalent mutant, because no endpoint kind is keyed on GET, so any other name reads the same.
    (parsed.options.length > 0 ? 'POST' : 'GET');
  const shape = merge === undefined ? (number === '' ? 'collection' : 'number') : 'merge';
  const kind = ENDPOINT_KINDS.get(`${shape} ${method}`);
  if (kind === undefined) return null;
  const readField =
    input === undefined
      ? readFlagFields(parsed, located)
      : readJsonFields(readFile(input, '--input', located));
  return buildCall(kind, { owner, repo, number }, readField);
}

function readShellCall(
  call: ShellCall,
  directory: string,
  world: HookWorld,
): PullRequestCall | null {
  const [command, verb] = call.words;
  const target = { owner: OWNER, repo: REPO, number: command?.value ?? '' };
  if (KAIZEN_MERGE.test(call.name)) return buildCall('merge', target, () => null);
  if (call.name !== 'gh' || command === undefined) return null;
  const located: Located = { directory, stdin: call.stdin, world };
  if (command.value === 'api') return readApiCall(call.words, located);
  const kind = PORCELAIN_KINDS.get(verb?.value);
  if (command.value !== 'pr' || kind === undefined) return null;
  return readPorcelainCall(kind, call.words, located);
}

interface LocatedPullRequestCall {
  readonly call: PullRequestCall;
  readonly directory: string;
}

type CallInput = Pick<HookInput, 'tool_name' | 'tool_input' | 'cwd'>;

export function locatePullRequestCall(
  input: CallInput,
  world: HookWorld,
): LocatedPullRequestCall | null {
  const start = selectStartDirectory(input, world);
  const toolInput = input.tool_input ?? {};
  if (input.tool_name !== 'Bash') {
    const called = KIND_BY_ACTION.find(([action]) => isCallTo(action, input.tool_name));
    return called === undefined
      ? null
      : { call: readToolCall(called[1], toolInput), directory: start };
  }
  const command = toolInput['command'];
  if (typeof command !== 'string') return null;
  const written = new Map<string, string | null>();
  const changed = new Set<string>();
  const readText = (path: string): string | null =>
    changed.has(path) ? null : (written.get(path) ?? world.readText(path));
  for (const call of listShellCalls(command, start)) {
    const { directory } = call;
    if (call.output?.isExpanded === false) {
      const output = resolve(directory, call.output.value);
      written.set(output, call.stdin);
      if (call.stdin === null) changed.add(output);
    }
    const read = readShellCall(call, directory, { ...world, readText });
    if (read !== null) return { call: read, directory };
    if (call.words.some((word) => BODY_CHECKER.test(word.value))) continue;
    for (const word of call.words) changed.add(resolve(directory, word.value));
  }
  return null;
}

export function readPullRequestCall(input: CallInput, world: HookWorld): PullRequestCall | null {
  return locatePullRequestCall(input, world)?.call ?? null;
}
