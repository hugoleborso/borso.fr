// @FollowsBlueprint utils-pure-module
import { type Check, type HookWorld, PASS, refuse, type Verdict } from '../check.core.ts';

const RULE = 'kaizen-sweep-is-seeded';
const DESKTOP_START = 'mcp__ccd_session__start_session';
const END_OF_TURN_BOX = 'mcp__ccd_turn__wrap_up';
const SWEPT_PULL_REQUEST = /after-task-kaizen[\s\S]*?(?:PR|pull request) #(\d+)/iu;

const NAMED_BY_ITS_SOURCE = /#?\d{2,}|\bPR\b|pull request|leçon|lesson/iu;

function isNamedAfterItsDefect(title: unknown): boolean {
  return (
    typeof title === 'string' &&
    /^Kaizen : \S+(?: \S+){2,}/u.test(title) &&
    !NAMED_BY_ITS_SOURCE.test(title)
  );
}

function hasOperatorMessages(world: HookWorld, pullRequest: string): boolean {
  const branch = `claude/lessons-from-pr-${pullRequest}`;
  if (world.run('git', ['fetch', '-q', 'origin', branch]).status !== 0) return false;
  const path = `FETCH_HEAD:docs/features/meta/lessons-from-pr-${pullRequest}/operator-messages.md`;
  return world.run('git', ['cat-file', '-e', path]).status === 0;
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
    if (
      /after-task-kaizen/u.test(String(prompt)) &&
      !isNamedAfterItsDefect(input.tool_input?.['title'])
    ) {
      return refuse(RULE, 'started a kaizen session with a title that names no defect', [
        'refused: the operator reads the title in his list of conversations, and a pull request number tells him nothing.',
        'Name what went wrong, in French, as he would tell it: « Kaizen : le plateau qui rétrécit à chaque échange ».',
      ]);
    }
    const pullRequest =
      typeof prompt === 'string' ? SWEPT_PULL_REQUEST.exec(prompt)?.[1] : undefined;
    if (pullRequest === undefined || hasOperatorMessages(world, pullRequest)) return PASS;
    return refuse(RULE, 'started a kaizen sweep session its branch does not seed', [
      `refused: origin/claude/lessons-from-pr-${pullRequest} holds no operator-messages.md, and only this session can read its transcript.`,
      `Cut claude/lessons-from-pr-${pullRequest} from origin/main, read node_modules/.bin/tsx scripts/kaizen/operator-messages.ts, restate each correction in engineering words with no quote, because the repository is public, in docs/features/meta/lessons-from-pr-${pullRequest}/operator-messages.md, commit, push, then start the session on that branch.`,
    ]);
  },
};
