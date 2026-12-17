// @FollowsBlueprint utils-pure-module
import { type Check, PASS, refuse } from '../check.core.ts';

const RULE = 'agent-runs-in-worktree';
const ISOLATIONS = new Set(['worktree', 'remote']);
const READ_ONLY_AGENTS = new Set(['Explore', 'Plan', 'claude-code-guide', 'web-fetch']);

export const agentRunsInWorktree: Check = {
  name: RULE,
  tools: /^(Agent|Task)$/u,
  run(input) {
    const isolation = String(input.tool_input?.['isolation']);
    if (READ_ONLY_AGENTS.has(String(input.tool_input?.['subagent_type']))) {
      if (isolation !== 'worktree') return PASS;
      return refuse(RULE, 'a read-only agent call asks for a worktree', [
        "A worktree starts on main, and a read-only agent will not reset it to this session's branch, so it reads main.",
        'It writes nothing, so it needs no worktree. Drop `isolation` from this call.',
      ]);
    }
    if (ISOLATIONS.has(isolation)) return PASS;
    return refuse(RULE, 'a subagent call has no worktree isolation', [
      'Every subagent that can write runs in its own git worktree, as CLAUDE.md says.',
      'An agent in the shared checkout sees and stages the half-written files of every other agent.',
      'Add `isolation: "worktree"` to this call, or `isolation: "remote"` for a remote agent.',
    ]);
  },
};
