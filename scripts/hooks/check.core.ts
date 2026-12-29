// @FollowsBlueprint utils-pure-module
import type { AgentAction } from './agent-actions.core.ts';

export type HookEvent =
  | 'PreToolUse'
  | 'PostToolUse'
  | 'PostToolUseFailure'
  | 'Stop'
  | 'SessionStart';

export interface HookInput {
  readonly hook_event_name: HookEvent;
  readonly tool_name?: string;
  readonly tool_input?: Readonly<Record<string, unknown>>;
  readonly tool_response?: unknown;
  readonly transcript_path?: string;
  readonly cwd?: string;
  readonly agent_id?: string;
  readonly agent_type?: string;
  readonly session_id?: string;
  readonly source?: string;
  readonly stop_hook_active?: boolean;
  readonly error?: string;
}

export interface CommandResult {
  readonly status: number;
  readonly stdout: string;
  readonly stderr: string;
}

export interface HookWorld {
  readonly projectDirectory: string;
  readEnvironment(name: string): string | undefined;
  readText(path: string): string | null;
  run(command: string, args: readonly string[], input?: string): CommandResult;
}

export interface BlindCheck {
  readonly check: string;
  readonly action: AgentAction;
}

export type Verdict = (
  | { readonly kind: 'pass'; readonly acted?: true }
  | {
      readonly kind: 'refuse';
      readonly rule: string;
      readonly lines: readonly string[];
      readonly summary: string;
    }
  | { readonly kind: 'context'; readonly text: string }
  | { readonly kind: 'ask'; readonly reason: string }
  | { readonly kind: 'block'; readonly reason: string }
) & { readonly blind?: readonly BlindCheck[] };

export interface Check {
  readonly name: string;
  readonly tools: RegExp | null;
  readonly actions?: readonly AgentAction[];
  run(input: HookInput, world: HookWorld): Verdict;
}

export interface HookOutcome {
  readonly exitCode: 0 | 2;
  readonly stdout: string;
  readonly stderr: string;
  readonly refusals: readonly { readonly rule: string; readonly summary: string }[];
}

export const PASS: Verdict = { kind: 'pass' };

export const ACTED = { kind: 'pass', acted: true } as const satisfies Verdict;

export function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isAbsent(value: unknown): boolean {
  return value === undefined || value === null || value === false;
}

export function readGitPath(world: HookWorld, directory: string, flag: string): string {
  const result = world.run('git', ['-C', directory, 'rev-parse', '--path-format=absolute', flag]);
  return result.status === 0 ? result.stdout.trim() : '';
}

const NOTHING_RAN =
  '[hook] Nothing in this call ran. In a chained command, rerun the other steps on their own.';

export function refuse(rule: string, summary: string, lines: readonly string[]): Verdict {
  return { kind: 'refuse', rule, summary, lines: lines.map((line) => `[${rule}] ${line}`) };
}

export function selectChecksFor(checks: readonly Check[], toolName: string | undefined): Check[] {
  return checks.filter((check) => check.tools === null || check.tools.test(toolName ?? ''));
}

function renderRefusals(event: HookEvent, verdicts: readonly Verdict[]): HookOutcome | null {
  const refusals = verdicts.filter((verdict) => verdict.kind === 'refuse');
  if (refusals.length === 0) return null;
  const lines = refusals.flatMap((refusal) => refusal.lines);
  const closing = event === 'PreToolUse' ? [NOTHING_RAN] : [];
  return {
    exitCode: 2,
    stdout: '',
    stderr: [...lines, ...closing].join('\n') + '\n',
    refusals: refusals.map(({ rule, summary }) => ({ rule, summary })),
  };
}

function renderBlocks(verdicts: readonly Verdict[]): HookOutcome | null {
  const blocks = verdicts.filter((verdict) => verdict.kind === 'block');
  if (blocks.length === 0) return null;
  const reason = blocks.map((block) => block.reason).join('\n\n');
  return {
    exitCode: 0,
    stdout: JSON.stringify({ decision: 'block', reason }),
    stderr: '',
    refusals: [],
  };
}

function renderQuestions(event: HookEvent, verdicts: readonly Verdict[]): HookOutcome | null {
  const questions = verdicts.filter((verdict) => verdict.kind === 'ask');
  if (questions.length === 0) return null;
  const hookSpecificOutput = {
    hookEventName: event,
    permissionDecision: 'ask',
    permissionDecisionReason: questions.map((question) => question.reason).join('\n\n'),
  };
  return { exitCode: 0, stdout: JSON.stringify({ hookSpecificOutput }), stderr: '', refusals: [] };
}

function renderContexts(event: HookEvent, verdicts: readonly Verdict[]): HookOutcome {
  const notes = verdicts.filter((verdict) => verdict.kind === 'context');
  if (notes.length === 0) return { exitCode: 0, stdout: '', stderr: '', refusals: [] };
  const additionalContext = notes.map((note) => note.text).join('\n\n');
  return {
    exitCode: 0,
    stdout: JSON.stringify({ hookSpecificOutput: { hookEventName: event, additionalContext } }),
    stderr: '',
    refusals: [],
  };
}

export function renderOutcome(input: HookInput, verdicts: readonly Verdict[]): HookOutcome {
  return (
    renderRefusals(input.hook_event_name, verdicts) ??
    renderBlocks(verdicts) ??
    renderQuestions(input.hook_event_name, verdicts) ??
    renderContexts(input.hook_event_name, verdicts)
  );
}

const REFUSED_CALL_END_LENGTH = 100;

// @FollowsBlueprint core-projection
export function describeRefusedCall(input: HookInput): string {
  const toolName = input.tool_name ?? input.hook_event_name;
  const toolInput = input.tool_input ?? {};
  const target = toolInput['command'] ?? toolInput['file_path'] ?? toolInput['url'];
  if (typeof target !== 'string') return toolName;
  const call = target.replace(/\s+/gu, ' ');
  if (call.length <= 2 * REFUSED_CALL_END_LENGTH) return `${toolName} ${call}`;
  return `${toolName} ${call.slice(0, REFUSED_CALL_END_LENGTH)} … ${call.slice(-REFUSED_CALL_END_LENGTH)}`;
}
