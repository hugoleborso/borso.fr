import { describe, expect, it } from 'vitest';
import type { HookWorld } from '../check.core.ts';
import { notificationGetsNoReply } from './notification-gets-no-reply.core.ts';

const UNUSED_WORLD: HookWorld = {
  projectDirectory: '/repo',
  readEnvironment: () => undefined,
  readText: () => null,
  run: () => ({ status: 0, stdout: '', stderr: '' }),
};

// @FollowsBlueprint test-pure-unit
describe('notificationGetsNoReply', () => {
  it('fires on ReadNotifications only', () => {
    expect(notificationGetsNoReply.tools?.test('ReadNotifications')).toBe(true);
    expect(notificationGetsNoReply.tools?.test('ReadNotificationsLater')).toBe(false);
  });

  it('puts the reply rule at the moment a notification is read, whatever it holds', () => {
    expect(
      notificationGetsNoReply.run(
        { hook_event_name: 'PostToolUse', tool_name: 'ReadNotifications' },
        UNUSED_WORLD,
      ),
    ).toEqual({
      kind: 'context',
      text: '[notification-reply] Unless you push, merge or fix something, or CI turned red, end this turn with a single "." and nothing else: a preview comment or CI running is not news, and Claude Code refuses an empty turn or a lone space (measured 2026-11-26). Once CI is green on the head you last pushed and the pull request waits only on the operator, unsubscribe from it (unsubscribe_pr_activity) instead of replying, because every later wake would force a reply he does not want. A question he has not answered yet is never asked again: he still sees it, and PR #478 asked one 13 times. In a session titled « [Done] … », the "." is the whole turn even for a message from another session: relay nothing, start nothing.',
    });
  });
});
