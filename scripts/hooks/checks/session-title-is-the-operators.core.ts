// @FollowsBlueprint utils-pure-module
import { onActions } from '../agent-actions.core.ts';
import { type Check, type HookWorld, PASS, type Verdict } from '../check.core.ts';

export const AGREED_ENDING = /^(?:\[Done\]|Bloqué :) \S/u;

function readSessionNumber(sessionId: unknown): string | undefined {
  return String(sessionId).split('_')[1];
}

function isThisSession(sessionId: unknown, world: HookWorld): boolean {
  const own = world.readEnvironment('CLAUDE_CODE_REMOTE_SESSION_ID');
  return own !== undefined && readSessionNumber(sessionId) === readSessionNumber(own);
}

export const sessionTitleIsTheOperators: Check = {
  name: 'session-title-is-the-operators',
  ...onActions('rename a session'),
  run(input, world): Verdict {
    const { title, session_id: sessionId } = input.tool_input ?? {};
    if (AGREED_ENDING.test(String(title)) && isThisSession(sessionId, world)) return PASS;
    return {
      kind: 'ask',
      reason: `Renommer cette session en « ${String(title)} » ? Un agent ne change jamais un titre sans ton accord.`,
    };
  },
};
