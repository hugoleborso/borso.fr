// @FollowsBlueprint utils-pure-module
import { listNameForms } from './agent-actions.core.ts';
import { type Check, type HookEvent, isRecord } from './check.core.ts';

export const HOOK_COMMAND =
  'NODE_COMPILE_CACHE="${TMPDIR:-/tmp}/borso-hook-compile-cache" node "$CLAUDE_PROJECT_DIR"/scripts/hooks/hook.ts';

const EXACT_NAMES = /^[\w|-]+$/u;

interface SettingsHookCommand {
  readonly event: string;
  readonly command: string;
  readonly matcher: string;
}

function readArray(value: unknown): readonly unknown[] {
  // Stryker disable next-line ArrayDeclaration: every caller reads only records from the list, and a placeholder string is not one, so no outcome can tell it from an empty list
  return Array.isArray(value) ? value : [];
}

function readCommandsOfGroup(event: string, group: unknown): SettingsHookCommand[] {
  if (!isRecord(group)) return [];
  const matcher = typeof group['matcher'] === 'string' ? group['matcher'] : '';
  return readArray(group['hooks']).flatMap((hook) =>
    isRecord(hook) && typeof hook['command'] === 'string'
      ? [{ event, matcher, command: hook['command'] }]
      : [],
  );
}

export function listSettingsHookCommands(settings: unknown): SettingsHookCommand[] {
  if (!isRecord(settings) || !isRecord(settings['hooks'])) return [];
  return Object.entries(settings['hooks']).flatMap(([event, groups]) =>
    readArray(groups).flatMap((group) => readCommandsOfGroup(event, group)),
  );
}

export function selectForeignHookCommands(settings: unknown): SettingsHookCommand[] {
  return listSettingsHookCommands(settings).filter(({ command }) => command !== HOOK_COMMAND);
}

function listToolsNamedBy(check: Check): string[] {
  if (check.tools === null) return [];
  if (check.actions !== undefined) return check.actions.flatMap(listNameForms);
  return check.tools.source
    .replace(/^\^\(?(?:\?:)?/u, '')
    .replace(/\)?\$$/u, '')
    .split('|');
}

function isMatchedBy(matcher: string, toolName: string): boolean {
  if (matcher === '*') return true;
  if (EXACT_NAMES.test(matcher)) return matcher.split('|').includes(toolName);
  return new RegExp(matcher, 'u').test(toolName);
}

export function listToolsNoMatcherReaches(
  settings: unknown,
  checksByEvent: Readonly<Record<HookEvent, readonly Check[]>>,
): string[] {
  const commands = listSettingsHookCommands(settings);
  return Object.entries(checksByEvent).flatMap(([event, checks]) =>
    checks
      .flatMap(listToolsNamedBy)
      .flatMap((toolName) =>
        commands.some(
          (command) => command.event === event && isMatchedBy(command.matcher, toolName),
        )
          ? []
          : [`${event} ${toolName}`],
      ),
  );
}

export function describeWorktreeBase(settings: unknown): string[] {
  const worktree = isRecord(settings) ? settings['worktree'] : undefined;
  if (isRecord(worktree) && worktree['baseRef'] === 'head') return [];
  return [
    '  worktree.baseRef is not "head", so Claude Code opens the worktree of each agent on origin/main instead of the commit of its session',
  ];
}
