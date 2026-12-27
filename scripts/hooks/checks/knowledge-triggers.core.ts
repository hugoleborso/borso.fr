// @FollowsBlueprint utils-pure-module
import {
  type Check,
  type HookInput,
  type HookWorld,
  PASS,
  type Verdict,
  isRecord,
  isAbsent,
} from '../check.core.ts';
import { stripStringBodies } from '../shell-command.core.ts';

type TriggerKind = 'paths' | 'commands' | 'output';

interface KnowledgeEntry {
  readonly path: string;
  readonly summary: string;
  readonly paths: readonly string[];
  readonly commands: readonly string[];
  readonly output: readonly string[];
}

interface Moment {
  readonly kind: TriggerKind;
  readonly subjects: readonly string[];
}

const KNOWLEDGE_DIRECTORY = 'docs/knowledge';
const LOOKUP = '.claude/knowledge-triggers.json';
const MAXIMUM_ENTRIES = 3;
const STATUS_WIDTH = 'XY '.length;
const OUTPUT_HEAD = 20000;
const OUTPUT_TAIL = 20000;
const WRITE_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
const CASE_INSENSITIVE_PREFIX = '(?i)';
const MOMENTS: Readonly<Record<TriggerKind, string>> = {
  paths: 'A file changed here',
  commands: 'The command about to run',
  output: 'What that call printed',
};

function jqToString(value: unknown): string {
  if (typeof value === 'string') return value;
  return JSON.stringify(value) ?? 'null';
}

function firstPresent(...values: readonly unknown[]): string {
  const present = values.find((value) => !isAbsent(value));
  return present === undefined ? '' : jqToString(present);
}

function dropTrailingNewlines(text: string): string {
  return text.replace(/\n+$/u, '');
}

const PATTERN_TOKEN = /\\[\s\S]|\[(?:\\[\s\S]|[^\]\\])*\]|[.$]/gu;
const JQ_TOKEN_MEANINGS: Readonly<Record<string, string>> = { '.': '[^\\n]', $: '(?=\\n?$)' };

export function toJavaScriptPattern(onigurumaPattern: string): RegExp {
  const isCaseInsensitive = onigurumaPattern.startsWith(CASE_INSENSITIVE_PREFIX);
  const pattern = isCaseInsensitive
    ? onigurumaPattern.slice(CASE_INSENSITIVE_PREFIX.length)
    : onigurumaPattern;
  const source = pattern.replace(PATTERN_TOKEN, (token) => JQ_TOKEN_MEANINGS[token] ?? token);
  return new RegExp(source, isCaseInsensitive ? 'i' : '');
}

function readStrings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
}

function readEntry(value: unknown): KnowledgeEntry[] {
  if (!isRecord(value)) return [];
  const { path, summary } = value;
  if (typeof path !== 'string' || typeof summary !== 'string') return [];
  return [
    {
      path,
      summary,
      paths: readStrings(value['paths']),
      commands: readStrings(value['commands']),
      output: readStrings(value['output']),
    },
  ];
}

export function parseLookup(text: string | null): KnowledgeEntry[] {
  try {
    const lookup: unknown = JSON.parse(String(text));
    // Stryker disable next-line ConditionalExpression,LogicalOperator: equivalent mutant, because a lookup without an entry list then throws inside this try, and the catch answers the same empty list.
    return isRecord(lookup) && Array.isArray(lookup['entries'])
      ? lookup['entries'].flatMap(readEntry)
      : [];
  } catch {
    return [];
  }
}

function findLookupStaleness(world: HookWorld): boolean | null {
  const newer = world.run('find', [
    KNOWLEDGE_DIRECTORY,
    '(',
    '-path',
    KNOWLEDGE_DIRECTORY,
    '-o',
    '-name',
    '*.md',
    ')',
    '-newer',
    LOOKUP,
    '-print',
    '-quit',
  ]);
  if (newer.status !== 0) return null;
  return newer.stdout !== '';
}

function readFreshLookup(world: HookWorld): string | null {
  const current = world.readText(LOOKUP);
  const isStale =
    current === null
      ? world.run('test', ['-d', KNOWLEDGE_DIRECTORY]).status === 0 || null
      : findLookupStaleness(world);
  if (isStale === null) return null;
  if (!isStale) return current;
  const compiled = world.run('python3', ['scripts/knowledge-triggers.py', 'compile']);
  return compiled.status === 0 ? world.readText(LOOKUP) : null;
}

function truncateOutput(output: string): string {
  const characters = Array.from(output);
  if (characters.length <= OUTPUT_HEAD + OUTPUT_TAIL) return output;
  return `${characters.slice(0, OUTPUT_HEAD).join('')}\n${characters.slice(-OUTPUT_TAIL).join('')}`;
}

function readStreams(response: Readonly<Record<string, unknown>>): string | null {
  const stdout = isAbsent(response['stdout']) ? '' : response['stdout'];
  const stderr = isAbsent(response['stderr']) ? '' : response['stderr'];
  if (typeof stdout !== 'string' || typeof stderr !== 'string') return null;
  return `${stdout}\n${stderr}`;
}

function readResponseText(response: unknown): string | null {
  if (isRecord(response) && ('stdout' in response || 'stderr' in response)) {
    return readStreams(response);
  }
  return jqToString(response);
}

function readOutput(input: HookInput): string {
  if (!isAbsent(input.error)) return truncateOutput(jqToString(input.error));
  const response = readResponseText(input.tool_response);
  return response === null ? '' : truncateOutput(response);
}

function isOutputTool(input: HookInput, tool: string): boolean {
  if (input.hook_event_name === 'PostToolUse') return tool === 'Bash' || tool.startsWith('mcp__');
  return input.hook_event_name === 'PostToolUseFailure' && tool === 'Bash';
}

function selectMoment(input: HookInput): Moment | null {
  const tool = String(input.tool_name);
  const toolInput = input.tool_input ?? {};
  if (input.hook_event_name === 'PreToolUse' && WRITE_TOOLS.has(tool)) {
    return {
      kind: 'paths',
      subjects: [firstPresent(toolInput['file_path'], toolInput['notebook_path'])],
    };
  }
  if (input.hook_event_name === 'PreToolUse') {
    return { kind: 'commands', subjects: [firstPresent(toolInput['command'])] };
  }
  if (!isOutputTool(input, tool)) return null;
  if (/\.md\b/u.test(jqToString(input.tool_input ?? null))) return null;
  return { kind: 'output', subjects: [readOutput(input)] };
}

function compileOrSkip(pattern: string): RegExp[] {
  try {
    return [toJavaScriptPattern(pattern)];
  } catch {
    return [];
  }
}

function matchEntries(
  entries: readonly KnowledgeEntry[],
  { kind, subjects }: Moment,
): KnowledgeEntry[] {
  return entries.filter((entry) =>
    entry[kind]
      .flatMap(compileOrSkip)
      .some((pattern) => subjects.some((subject) => pattern.test(subject))),
  );
}

function selectMatches(entries: readonly KnowledgeEntry[], moment: Moment): string[] {
  const matched = matchEntries(entries, moment);
  if (moment.kind !== 'commands') return matched.map(({ path }) => path);
  const invoked = moment.subjects.map((command) =>
    dropTrailingNewlines(stripStringBodies(command)),
  );
  return matchEntries(matched, { kind: 'commands', subjects: invoked }).map(({ path }) => path);
}

function openSeenFile(input: HookInput, world: HookWorld): string | null {
  const session = [input.session_id, input.agent_id]
    .filter((part) => typeof part === 'string' && part !== '')
    .join('-')
    .replace(/[^A-Za-z0-9_-]/gu, '');
  if (session === '') return null;
  const temporaryDirectory = world.readEnvironment('TMPDIR') || '/tmp';
  const seen = `${temporaryDirectory}/knowledge-triggers-${session}.seen`;
  return world.run('touch', [seen]).status === 0 ? seen : null;
}

function selectFresh(matched: readonly string[], seen: string | null, world: HookWorld): string[] {
  const seenLines = new Set((seen === null ? null : world.readText(seen))?.split('\n'));
  const fresh = matched.filter((entry) => !seenLines.has(entry)).slice(0, MAXIMUM_ENTRIES);
  if (seen !== null && fresh.length > 0) world.run('tee', ['-a', seen], `${fresh.join('\n')}\n`);
  return fresh;
}

export function renderKnowledgeContext(
  entries: readonly KnowledgeEntry[],
  selected: readonly string[],
  kind: TriggerKind,
): string {
  const found = entries.filter((entry) => selected.includes(entry.path));
  const isOne = found.length === 1;
  const lines = found.map((entry) => `- \`${entry.path}\`: ${entry.summary}`);
  return (
    `[knowledge] ${MOMENTS[kind]} matches ${isOne ? 'a knowledge entry' : 'knowledge entries'}` +
    ` written after the same moment cost a session before. Read ${isOne ? 'it' : 'them'}` +
    ` before concluding anything:\n\n${lines.join('\n')}`
  );
}

function printMatches(moment: Moment | null, input: HookInput, world: HookWorld): Verdict {
  if (moment === null) return PASS;
  const subjects = moment.subjects.map(dropTrailingNewlines).filter(Boolean);
  if (subjects.length === 0) return PASS;
  const entries = parseLookup(readFreshLookup(world));
  const matched = selectMatches(entries, { kind: moment.kind, subjects });
  if (matched.length === 0) return PASS;
  const selected = selectFresh(matched, openSeenFile(input, world), world);
  if (selected.length === 0) return PASS;
  return { kind: 'context', text: renderKnowledgeContext(entries, selected, moment.kind) };
}

function runKnowledgeTriggers(input: HookInput, world: HookWorld): Verdict {
  return printMatches(selectMoment(input), input, world);
}

function listUncommittedFiles(world: HookWorld): string[] {
  const { stdout } = world.run('git', ['status', '--porcelain', '--untracked-files=all']);
  return stdout.split('\n').flatMap((line) => line.slice(STATUS_WIDTH).split(' -> '));
}

export const knowledgeTriggersBeforeTool: Check = {
  name: 'knowledge-triggers',
  tools: /^(?:Write|Edit|MultiEdit|NotebookEdit|Bash)$/u,
  run: runKnowledgeTriggers,
};

export const knowledgeTriggersAfterTool: Check = {
  ...knowledgeTriggersBeforeTool,
  tools: /^(?:Bash|mcp__.*)$/u,
};

export const knowledgeTriggersOnFailure: Check = {
  ...knowledgeTriggersAfterTool,
  tools: /^Bash$/u,
};

export const knowledgeTriggersOnChangedFiles: Check = {
  ...knowledgeTriggersOnFailure,
  run: (input, world) =>
    printMatches({ kind: 'paths', subjects: listUncommittedFiles(world) }, input, world),
};
