/**
 * @DependsOnExternal node-process
 */
// @FollowsBlueprint adapter-external-service
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  type Check,
  type HookEvent,
  type HookInput,
  type HookOutcome,
  type HookWorld,
  describeRefusedCall,
  PASS,
  renderOutcome,
  selectChecksFor,
  type Verdict,
} from './check.core.ts';

const PROJECT_DIRECTORY =
  process.env['CLAUDE_PROJECT_DIR'] ?? resolve(import.meta.dirname, '..', '..');

function readTextOrNull(path: string): string | null {
  try {
    return readFileSync(resolve(PROJECT_DIRECTORY, path), 'utf8');
  } catch {
    return null;
  }
}

function runIn(cwd: string): HookWorld['run'] {
  return (command, args, input) => {
    const result = spawnSync(command, args, { cwd, input, encoding: 'utf8' });
    return { status: result.status ?? 1, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
  };
}

function runSafely(check: Check, input: HookInput, checkout: string): Verdict {
  const world: HookWorld = {
    projectDirectory: PROJECT_DIRECTORY,
    readEnvironment: (name) => process.env[name],
    readText: readTextOrNull,
    run: runIn(checkout),
  };
  try {
    return check.run(input, world);
  } catch (error) {
    process.stderr.write(`[hook-error] ${check.name}: ${String(error)}\n`);
    return PASS;
  }
}

function locateCallerCheckout(input: HookInput): string {
  const root = runIn(input.cwd ?? PROJECT_DIRECTORY)('git', ['rev-parse', '--show-toplevel']);
  return root.status === 0 ? root.stdout.trim() : PROJECT_DIRECTORY;
}

function logRefusals(outcome: HookOutcome, input: HookInput, checkout: string): void {
  if (input.session_id === undefined || outcome.refusals.length === 0) return;
  for (const { rule, summary } of outcome.refusals) {
    const logged = runIn(checkout)(join(checkout, 'scripts/kaizen.sh'), [
      'log',
      '--from',
      `hook:${rule}`,
      '--where',
      describeRefusedCall(input),
      summary,
    ]);
    process.stderr.write(logged.stdout);
  }
}

export function runHook(checksByEvent: Readonly<Record<HookEvent, readonly Check[]>>): void {
  const input: HookInput = JSON.parse(readFileSync(0, 'utf8'));
  const checks = checksByEvent[input.hook_event_name] ?? [];
  const checkout = locateCallerCheckout(input);
  const verdicts = selectChecksFor(checks, input.tool_name).map((check) =>
    runSafely(check, input, checkout),
  );
  const outcome = renderOutcome(input, verdicts);
  logRefusals(outcome, input, checkout);
  process.stdout.write(outcome.stdout);
  process.stderr.write(outcome.stderr);
  process.exitCode = outcome.exitCode;
}
