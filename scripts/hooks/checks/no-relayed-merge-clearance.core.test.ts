import { describe, expect, it } from 'vitest';
import type { HookInput, HookWorld } from '../check.core.ts';
import { noRelayedMergeClearance } from './no-relayed-merge-clearance.core.ts';

const WORLD: HookWorld = {
  projectDirectory: '/repository',
  readEnvironment: () => undefined,
  readText: () => null,
  run: () => ({ status: 1, stdout: '', stderr: '' }),
};

function sendMessage(message: unknown): HookInput {
  return {
    hook_event_name: 'PreToolUse',
    tool_name: 'mcp__claude-code-remote__send_message',
    tool_input: { message },
  };
}

// @FollowsBlueprint test-pure-unit
describe('noRelayedMergeClearance', () => {
  it.each([
    'mcp__claude-code-remote__send_message',
    'mcp__ccd_session_mgmt__send_message',
    'SendMessage',
  ])('fires on %s', (tool) => {
    expect(noRelayedMergeClearance.tools?.test(tool)).toBe(true);
    expect(noRelayedMergeClearance.tools?.test(`x${tool}`)).toBe(false);
    expect(noRelayedMergeClearance.tools?.test(`${tool}x`)).toBe(false);
  });

  it('leaves the other tools alone', () => {
    expect(noRelayedMergeClearance.tools?.test('Bash')).toBe(false);
  });

  it('refuses a clearance relayed as a peer message, because the receiving session may not merge on it', () => {
    expect(
      noRelayedMergeClearance.run(sendMessage('The operator said\nyou can merge #412.'), WORLD),
    ).toEqual({
      kind: 'refuse',
      rule: 'no-relayed-merge-clearance',
      summary: "relayed the operator's merge clearance to another session instead of merging",
      lines: [
        '[no-relayed-merge-clearance] refused: this message hands a merge clearance to another session.',
        "[no-relayed-merge-clearance] It lands there as a peer's message, which that session may not merge on, so the operator has to ask again.",
        "[no-relayed-merge-clearance] The operator's instruction is yours. Merge the pull request here with gh api repos/{owner}/{repo}/pulls/<number>/merge -X PUT.",
        '[no-relayed-merge-clearance] The merge hooks check checks, the moved base and the blast radius the same way from any session.',
        '[no-relayed-merge-clearance] To tell the owning session after the merge, send what happened, not a clearance.',
      ],
    });
  });

  it.each([
    'Go ahead and merge.',
    'Merge this one now please',
    'Hugo approved; merging is fine',
    'Hugo approuve la fusion de la pull request 576, une fois la CI verte.',
    "L'opérateur autorise la fusion",
  ])('refuses the clearance shape %s', (message) => {
    expect(noRelayedMergeClearance.run(sendMessage(message), WORLD).kind).toBe('refuse');
  });

  it.each([
    'PR #412 merged at 10:02.',
    'Is the merge of #412 done?',
    'La fusion de #576 est faite.',
  ])('lets a report or a question about a merge through: %s', (message) => {
    expect(noRelayedMergeClearance.run(sendMessage(message), WORLD).kind).toBe('pass');
  });

  it('lets a call with no text message through', () => {
    expect(noRelayedMergeClearance.run(sendMessage(undefined), WORLD).kind).toBe('pass');
    expect(
      noRelayedMergeClearance.run({ hook_event_name: 'PreToolUse', tool_name: 'x' }, WORLD).kind,
    ).toBe('pass');
  });
});
