// @FollowsBlueprint utils-pure-module
import { type Check, type HookWorld, PASS, type Verdict } from '../check.core.ts';

const AGREED_ENDING = /^(Feature terminée|Bloqué) : \S/u;
const ID_PREFIX = /^(cse|session)_/u;

function isThisSession(sessionId: unknown, world: HookWorld): boolean {
  const own = (world.readEnvironment('CLAUDE_CODE_REMOTE_SESSION_ID') ?? '').replace(ID_PREFIX, '');
  return own !== '' && typeof sessionId === 'string' && sessionId.replace(ID_PREFIX, '') === own;
}

export const sessionTitleIsTheOperators: Check = {
  name: 'session-title-is-the-operators',
  tools: /^mcp__claude-code-remote__set_session_title$/u,
  run(input, world): Verdict {
    const title = input.tool_input?.['title'];
    const isAgreed =
      typeof title === 'string' &&
      AGREED_ENDING.test(title) &&
      isThisSession(input.tool_input?.['session_id'], world);
    if (isAgreed) return PASS;
    return {
      kind: 'ask',
      reason: `Renommer cette session en « ${String(title)} » ? Un agent ne change jamais un titre sans ton accord.`,
    };
  },
};
