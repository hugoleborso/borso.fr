// @FollowsBlueprint utils-pure-module
import { type Check, PASS, refuse } from '../check.core.ts';

const RULE = 'agent-runs-in-worktree';
const ISOLATIONS = new Set(['worktree', 'remote']);

export const agentRunsInWorktree: Check = {
  name: RULE,
  tools: /^(Agent|Task)$/u,
  run(input) {
    if (ISOLATIONS.has(String(input.tool_input?.['isolation']))) return PASS;
    return refuse(RULE, 'a subagent call has no worktree isolation', [
      'Every subagent runs in its own git worktree, as CLAUDE.md says.',
      'An agent in the shared checkout sees and stages the half-written files of every other agent.',
      'Add `isolation: "worktree"` to this call, or `isolation: "remote"` for a remote agent.',
    ]);
  },
};
