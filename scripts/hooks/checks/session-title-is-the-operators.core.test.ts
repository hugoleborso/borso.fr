import { describe, expect, it } from 'vitest';
import type { HookInput, HookWorld } from '../check.core.ts';
import { sessionTitleIsTheOperators } from './session-title-is-the-operators.core.ts';

function worldOf(sessionId: string | undefined): HookWorld {
  return {
    projectDirectory: '/repository',
    readEnvironment: (name) => (name === 'CLAUDE_CODE_REMOTE_SESSION_ID' ? sessionId : undefined),
    readText: () => null,
    run: () => ({ status: 1, stdout: '', stderr: '' }),
  };
}

const TOOL = 'mcp__claude-code-remote__set_session_title';

function rename(title: unknown, sessionId: unknown = 'session_01A'): HookInput {
  return {
    hook_event_name: 'PreToolUse',
    tool_name: TOOL,
    tool_input: { title, session_id: sessionId },
  };
}

// @FollowsBlueprint test-pure-unit
describe('sessionTitleIsTheOperators', () => {
  it('fires on a rename alone, so a title given at creation passes', () => {
    expect(sessionTitleIsTheOperators.tools?.test(TOOL)).toBe(true);
    expect(sessionTitleIsTheOperators.tools?.test(`x${TOOL}`)).toBe(false);
    expect(sessionTitleIsTheOperators.tools?.test(`${TOOL}x`)).toBe(false);
    expect(sessionTitleIsTheOperators.tools?.test('mcp__claude-code-remote__create_session')).toBe(
      false,
    );
  });

  it('asks the operator before a rename, with the title he would see', () => {
    expect(sessionTitleIsTheOperators.run(rename('Kaizen 601'), worldOf('cse_01A'))).toEqual({
      kind: 'ask',
      reason:
        'Renommer cette session en « Kaizen 601 » ? Un agent ne change jamais un titre sans ton accord.',
    });
  });

  it.each(['Feature terminée : les votes', 'Bloqué : le domaine manque'])(
    'lets a session give itself the ending he agreed to: %s',
    (title) => {
      expect(sessionTitleIsTheOperators.run(rename(title), worldOf('cse_01A')).kind).toBe('pass');
      expect(sessionTitleIsTheOperators.run(rename(title), worldOf('session_01A')).kind).toBe(
        'pass',
      );
    },
  );

  it.each([
    ['another session', rename('Feature terminée : les votes', 'session_01B'), 'cse_01A'],
    ['a session it cannot name', rename('Feature terminée : les votes', ''), undefined],
    ['an id that is no text', rename('Feature terminée : les votes', 7), 'cse_7'],
    ['an ending with no subject', rename('Feature terminée : '), 'cse_01A'],
    ['an ending inside a title', rename('Kaizen, Feature terminée : x'), 'cse_01A'],
    ['no title', rename(undefined), 'cse_01A'],
    ['no input', { hook_event_name: 'PreToolUse', tool_name: TOOL } satisfies HookInput, 'cse_01A'],
  ])('asks for %s', (_case, input, sessionId) => {
    expect(sessionTitleIsTheOperators.run(input, worldOf(sessionId)).kind).toBe('ask');
  });
});
