// @FollowsBlueprint utils-pure-module
import { type Check, type HookWorld, PASS, refuse, type Verdict } from '../check.core.ts';

const RULE = 'kaizen-sweep-is-seeded';
const SWEPT_PULL_REQUEST = /after-task-kaizen[\s\S]*?(?:PR|pull request) #(\d+)/iu;

function hasOperatorMessages(world: HookWorld, pullRequest: string): boolean {
  const branch = `claude/lessons-from-pr-${pullRequest}`;
  if (world.run('git', ['fetch', '-q', 'origin', branch]).status !== 0) return false;
  const path = `FETCH_HEAD:docs/features/meta/lessons-from-pr-${pullRequest}/operator-messages.md`;
  return world.run('git', ['cat-file', '-e', path]).status === 0;
}

export const kaizenSweepIsSeeded: Check = {
  name: RULE,
  tools: /^mcp__claude-code-remote__create_session$/u,
  run(input, world): Verdict {
    const prompt = input.tool_input?.['prompt'];
    const pullRequest =
      typeof prompt === 'string' ? SWEPT_PULL_REQUEST.exec(prompt)?.[1] : undefined;
    if (pullRequest === undefined || hasOperatorMessages(world, pullRequest)) return PASS;
    return refuse(RULE, 'started a kaizen sweep session its branch does not seed', [
      `refused: origin/claude/lessons-from-pr-${pullRequest} holds no operator-messages.md, and only this session can read its transcript.`,
      `Cut claude/lessons-from-pr-${pullRequest} from origin/main, write the output of node_modules/.bin/tsx scripts/kaizen/operator-messages.ts to docs/features/meta/lessons-from-pr-${pullRequest}/operator-messages.md, commit, push, then start the session on that branch.`,
    ]);
  },
};
