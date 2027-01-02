// @FollowsBlueprint utils-pure-module
import { type Check, type HookWorld, PASS, refuse, type Verdict } from '../check.core.ts';

const RULE = 'kaizen-sweep-is-seeded';
const DESKTOP_START = 'mcp__ccd_session__start_session';
const END_OF_TURN_BOX = 'mcp__ccd_turn__wrap_up';
const STATUS_WIDTH = 'XY '.length;
const SWEPT_PULL_REQUEST = /after-task-kaizen[\s\S]*?(?:PR|pull request) #(\d+)/iu;

function hasOperatorMessages(world: HookWorld, pullRequest: string): boolean {
  const branch = `claude/lessons-from-pr-${pullRequest}`;
  if (world.run('git', ['fetch', '-q', 'origin', branch]).status !== 0) return false;
  const path = `FETCH_HEAD:docs/features/meta/lessons-from-pr-${pullRequest}/operator-messages.md`;
  return world.run('git', ['cat-file', '-e', path]).status === 0;
}

function listUnseededLogs(world: HookWorld): readonly string[] {
  const { stdout } = world.run('git', ['status', '--porcelain', '--', 'docs/kaizen']);
  return stdout
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => line.slice(STATUS_WIDTH))
    .filter((log) => world.run('git', ['diff', '--quiet', 'FETCH_HEAD', '--', log]).status !== 0);
}

export const kaizenSweepIsSeeded: Check = {
  name: RULE,
  tools:
    /^(mcp__claude-code-remote__create_session|mcp__ccd_session__start_session|mcp__ccd_turn__wrap_up)$/u,
  run(input, world): Verdict {
    if (input.tool_name === END_OF_TURN_BOX) {
      const ask = String(input.tool_input?.['ask']);
      if (!/kaizen/iu.test(ask) || /\b(merge|fusionne)\b/iu.test(ask)) return PASS;
      return refuse(RULE, 'asked the operator whether to run a kaizen sweep', [
        'refused: the operator ordered on 2026-12-14 that a due sweep starts unasked, and complained of this question on 2026-12-24.',
        "Decide by /after-task-kaizen's When to invoke. Start the sweep in its own session, then send the box without the question.",
      ]);
    }
    const prompt = input.tool_input?.['prompt'];
    if (input.tool_name === DESKTOP_START) {
      const isCard = input.tool_input?.['initiation'] === 'own_initiative';
      if (!isCard || !String(prompt).includes('after-task-kaizen')) return PASS;
      return refuse(RULE, 'put a kaizen sweep on a card the operator has to click', [
        'refused: own_initiative waits for a click, and the operator ordered on 2026-12-14 that a due sweep starts unasked.',
        'Call it again with initiation user_asked. If the app refuses that because an event began this turn, call it in the next turn the operator starts.',
      ]);
    }
    const pullRequest =
      typeof prompt === 'string' ? SWEPT_PULL_REQUEST.exec(prompt)?.[1] : undefined;
    if (pullRequest === undefined) return PASS;
    if (hasOperatorMessages(world, pullRequest)) {
      const [log] = listUnseededLogs(world);
      if (log === undefined) return PASS;
      return refuse(RULE, 'started a kaizen sweep without the last lines of the friction log', [
        `refused: ${log} holds lines written since the last commit, and origin/claude/lessons-from-pr-${pullRequest} lacks them.`,
        'Copy that file to the same path on that branch, commit, push, then start the session again.',
      ]);
    }
    return refuse(RULE, 'started a kaizen sweep session its branch does not seed', [
      `refused: origin/claude/lessons-from-pr-${pullRequest} holds no operator-messages.md, and only this session can read its transcript.`,
      `Cut claude/lessons-from-pr-${pullRequest} from origin/main, read node_modules/.bin/tsx scripts/kaizen/operator-messages.ts, restate each correction in engineering words with no quote, because the repository is public, in docs/features/meta/lessons-from-pr-${pullRequest}/operator-messages.md, commit, push, then start the session on that branch.`,
    ]);
  },
};
