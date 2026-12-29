// @FollowsBlueprint utils-pure-module
import { AGENT_ACTIONS, type AgentAction, isCallTo, listToolNames } from '../agent-actions.core.ts';
import {
  ACTED,
  type BlindCheck,
  type Check,
  type HookInput,
  type HookWorld,
  PASS,
  type Verdict,
} from '../check.core.ts';
import { type OfferedTools, readOfferedTools } from '../transcript.core.ts';

const RULE = 'hook-names-are-offered';
const READ = 'read';
const UNREADABLE = 'unreadable';

export const CANNOT_READ = `[${RULE}] cannot read the tools of this session, so no one knows whether a hook waits for a name nobody has. The transcript changed shape. Repair readOfferedTools in scripts/hooks/transcript.core.ts from the rows of this session's transcript.`;

export function listBlindChecks(
  checks: readonly Pick<Check, 'name' | 'actions'>[],
  offered: ReadonlySet<string>,
): BlindCheck[] {
  return checks.flatMap(({ name, actions = [] }) =>
    actions
      .filter((action) => ![...offered].some((toolName) => isCallTo(action, toolName)))
      .map((action) => ({ check: name, action })),
  );
}

function describeAction(action: AgentAction, blind: readonly BlindCheck[]): string {
  const waiting = blind.filter((entry) => entry.action === action).map(({ check }) => check);
  return `- ${action}: ${waiting.join(', ')} waits for ${listToolNames(action).join(', ')}`;
}

export function describeBlindChecks(blind: readonly BlindCheck[]): string | null {
  const actions = [...new Set(blind.map(({ action }) => action))].filter(
    (action) => AGENT_ACTIONS[action].isInEverySession,
  );
  if (actions.length === 0) return null;
  return [
    `[${RULE}] These hooks do nothing in this session, because none of its tools has a name they wait for:`,
    ...actions.map((action) => describeAction(action, blind)),
    'Find the tool that does it in your own tool list. Add its name to scripts/hooks/agent-actions.core.ts and to the PreToolUse matcher of .claude/settings.json, in the pull request of this session. If no tool does it here, say so in one line.',
  ].join('\n');
}

function readTools(input: HookInput, world: HookWorld): OfferedTools | null {
  try {
    return readOfferedTools(String(world.readText(String(input.transcript_path))));
  } catch {
    return null;
  }
}

function openMarkers(input: HookInput, world: HookWorld) {
  const directory = world.readEnvironment('TMPDIR') || '/tmp';
  const locate = (state: string): string =>
    `${directory}/${RULE}-${state}-${input.session_id ?? 'unknown'}`;
  return {
    has: (state: string): boolean => world.run('test', ['-e', locate(state)]).status === 0,
    leave: (state: string): void => void world.run('touch', ['--', locate(state)]),
  };
}

function judgeNames(checks: readonly Check[], input: HookInput, world: HookWorld): Verdict {
  const markers = openMarkers(input, world);
  if (input.stop_hook_active === true || markers.has(READ)) return PASS;
  const tools = readTools(input, world);
  if (tools === null) {
    if (markers.has(UNREADABLE)) return PASS;
    markers.leave(UNREADABLE);
    return { kind: 'block', reason: CANNOT_READ };
  }
  const blind = listBlindChecks(checks, tools.names);
  if (blind.length > 0 && tools.isStillConnecting) return PASS;
  markers.leave(READ);
  const reason = describeBlindChecks(blind);
  return reason === null ? { ...ACTED, blind } : { kind: 'block', reason, blind };
}

export function hookNamesAreOffered(checks: readonly Check[]): Check {
  return { name: RULE, tools: null, run: (input, world) => judgeNames(checks, input, world) };
}
