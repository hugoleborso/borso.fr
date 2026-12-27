// @FollowsBlueprint utils-pure-module
import { type Check, PASS, refuse } from '../check.core.ts';

const RULE = 'agent-runs-in-worktree';
const ISOLATIONS = new Set(['worktree', 'remote']);
export const READ_ONLY_AGENTS: ReadonlySet<string> = new Set([
  'Explore',
  'Plan',
  'claude-code-guide',
  'web-fetch',
]);

export const agentRunsInWorktree: Check = {
  name: RULE,
  tools: /^(Agent|Task)$/u,
  run(input) {
    const isReadOnly = READ_ONLY_AGENTS.has(String(input.tool_input?.['subagent_type']));
    if (isReadOnly !== ISOLATIONS.has(String(input.tool_input?.['isolation']))) return PASS;
    if (isReadOnly)
      return refuse(RULE, 'a read-only agent call asks for isolation', [
        'An isolated agent starts on main, which a read-only one reads instead of this branch. Drop `isolation`.',
      ]);
    return refuse(RULE, 'a subagent call has no worktree isolation', [
      'A subagent that can write runs in its own worktree, or it sees and stages the half-written files of every other agent. Add `isolation: "worktree"`, or `"remote"` for a remote agent. An agent that only reads goes as `subagent_type: "Explore"` without isolation, because a worktree starts on main.',
    ]);
  },
};
