// @FollowsBlueprint utils-pure-module
import { type Check, type HookWorld, PASS, refuse, type Verdict } from '../check.core.ts';
import { type CommandSpan, listCommandSpans } from '../shell-command.core.ts';

const RULE = 'no-discarding-reset';
const SAVED_WORK_DIRECTORY = '"$HOME/.cache/discarded-work"';
const PATCH_FILE = `${SAVED_WORK_DIRECTORY}/"$(date +%Y%m%dT%H%M%S%N)".patch`;
const DISCARDING_RESET_MODES: ReadonlySet<string> = new Set(['--hard', '--merge', '--keep']);
const STAGED_FLAGS: ReadonlySet<string> = new Set(['--staged', '-S']);
const WORKTREE_FLAGS: ReadonlySet<string> = new Set(['--worktree', '-W']);
const SOURCE_FLAGS: ReadonlySet<string> = new Set(['--source', '-s']);
const LITERAL_PATH = /^[\w./@+-]+$/u;
const TRACKED_CHANGES = ['status', '--porcelain', '--untracked-files=no', '--'];
const GIT_OPTIONS_WITH_A_VALUE: ReadonlySet<string> = new Set(['-C', '-c']);

interface Discard {
  readonly gitOptions: readonly string[];
  readonly isFromHead: boolean;
  readonly paths: readonly string[];
}

function listRestoredPaths(words: readonly string[]): string[] {
  const separator = words.indexOf('--');
  if (separator !== -1) return words.slice(separator + 1);
  return words.filter(
    (word, index) =>
      !word.startsWith('-') &&
      !words.slice(index - 1, index).some((previous) => SOURCE_FLAGS.has(previous)),
  );
}

function readRestore(gitOptions: readonly string[], words: readonly string[]): Discard | null {
  const isStaged = words.some((word) => STAGED_FLAGS.has(word));
  if (isStaged && !words.some((word) => WORKTREE_FLAGS.has(word))) return null;
  const hasSource = words.some((word) => SOURCE_FLAGS.has(word) || word.startsWith('--source='));
  return { gitOptions, isFromHead: isStaged || hasSource, paths: listRestoredPaths(words) };
}

function readCheckout(gitOptions: readonly string[], words: readonly string[]): Discard | null {
  const separator = words.indexOf('--');
  const paths =
    separator === -1 ? words.filter((word) => word === '.') : words.slice(separator + 1);
  if (separator === -1 && paths.length === 0) return null;
  return { gitOptions, isFromHead: separator > 0, paths };
}

function readDiscard(words: readonly string[]): Discard | null {
  if (words[0] !== 'git') return null;
  let index = 1;
  for (let word = words[index]; word?.startsWith('-') === true; word = words[index]) {
    index += GIT_OPTIONS_WITH_A_VALUE.has(word) ? 2 : 1;
  }
  const gitOptions = words.slice(1, index);
  const rest = words.slice(index + 1);
  switch (words[index]) {
    case 'reset':
      return rest.some((word) => DISCARDING_RESET_MODES.has(word))
        ? { gitOptions, isFromHead: true, paths: [] }
        : null;
    case 'checkout':
      return readCheckout(gitOptions, rest);
    case 'restore':
      return readRestore(gitOptions, rest);
    default:
      return null;
  }
}

function savePrefix(discard: Discard): string {
  const diff = [
    'git',
    ...discard.gitOptions,
    'diff',
    '--binary',
    '--no-color',
    ...(discard.isFromHead ? ['HEAD'] : []),
    ...(discard.paths.length > 0 ? ['--', ...discard.paths] : []),
  ].join(' ');
  return `{ mkdir -p ${SAVED_WORK_DIRECTORY} && ${diff} > ${PATCH_FILE} && `;
}

function saveDiscards(command: string, spans: readonly CommandSpan[]): string {
  let saved = command;
  for (const span of [...spans].reverse()) {
    const discard = readDiscard(span.words);
    if (discard === null) continue;
    const before = saved.slice(0, span.start);
    if (before.endsWith(savePrefix(discard))) continue;
    saved = `${before}${savePrefix(discard)}${saved.slice(span.start, span.end)}; }${saved.slice(span.end)}`;
  }
  return saved;
}

function hasNothingToDiscard(spans: readonly CommandSpan[], world: HookWorld): boolean {
  const [lone, ...others] = spans.map(({ words }) => readDiscard(words));
  if (lone === null || lone === undefined || others.length > 0) return false;
  const { gitOptions, paths } = lone;
  if (![...gitOptions, ...paths].every((word) => LITERAL_PATH.test(word))) return false;
  const tracked = world.run('git', [...gitOptions, ...TRACKED_CHANGES, ...paths]);
  return tracked.status === 0 && tracked.stdout === '';
}

export const noDiscardingReset: Check = {
  name: RULE,
  tools: /^Bash$/u,
  run(input, world): Verdict {
    const command = input.tool_input?.['command'];
    if (typeof command !== 'string') return PASS;
    const spans = listCommandSpans(command);
    const saved = saveDiscards(command, spans);
    if (saved === command || hasNothingToDiscard(spans, world)) return PASS;
    return refuse(RULE, 'discarded uncommitted work without saving it first', [
      'A hard reset, a checkout or a restore drops uncommitted work with no way back.',
      'Send this instead, which first has git diff save what it drops to a patch in ~/.cache/discarded-work:',
      saved,
      'To bring it back, from the same checkout: git apply "$(ls -t ~/.cache/discarded-work/*.patch | head -1)"',
    ]);
  },
};
