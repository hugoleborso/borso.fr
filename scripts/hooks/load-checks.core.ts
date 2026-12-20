// @FollowsBlueprint utils-pure-module
import { type Check, type HookEvent, refuse } from './check.core.ts';

const RULE = 'hooks-down';
const SUBAGENT_TOOLS = /^(Agent|Task)$/u;

export async function loadChecksOrRerun<Checks>(
  importChecks: () => Promise<Checks>,
  installAndRerun: (() => never) | null,
): Promise<Checks> {
  try {
    return await importChecks();
  } catch (error) {
    const isMissingPackage =
      error instanceof Error && 'code' in error && error.code === 'ERR_MODULE_NOT_FOUND';
    if (installAndRerun === null || !isMissingPackage) throw error;
    return installAndRerun();
  }
}

export function standInForUnloadableChecks(
  failure: unknown,
): Readonly<Record<HookEvent, readonly Check[]>> {
  const [place, ...rest] = String(failure instanceof Error ? failure.stack : failure).split('\n');
  const reason = rest.find((line) => line.includes('Error')) ?? '';
  const lines = [
    `No hook check ran on this call, because the checks do not load: ${String(place)} ${reason}`,
    'Every guard of scripts/hooks is off until that file parses. Repair it before any other call.',
  ];
  const check: Check = {
    name: RULE,
    tools: null,
    run: (input) =>
      SUBAGENT_TOOLS.test(String(input.tool_name))
        ? refuse(RULE, 'the hook checks do not load', lines)
        : { kind: 'context', text: lines.map((line) => `[${RULE}] ${line}`).join('\n') },
  };
  return {
    PreToolUse: [check],
    PostToolUse: [check],
    PostToolUseFailure: [],
    Stop: [],
    SessionStart: [check],
  };
}
