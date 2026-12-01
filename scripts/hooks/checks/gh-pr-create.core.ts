// @FollowsBlueprint utils-pure-module
import { validateBody } from '../../pr/pr-body.core.ts';
import { type Check, PASS, refuse, type Verdict } from '../check.core.ts';
import { PULL_REQUEST_TOOLS, readPullRequestCall } from '../pull-request-call.core.ts';

const RULE = 'open-pr';
const CHECKER = 'scripts/pr/check-pr-body.ts';
const CHECKER_TITLE = '# title placeholder for the checker';
const CHECKER_SUBJECT = 'the body';
const NO_BODY = 'the pull request carries no body, and one without a body is rejected.';

function refuseOpenPr(reason: string): Verdict {
  return refuse(RULE, `refused a pull request body: ${reason}`, [
    reason,
    'Draft from .claude/skills/open-pr/template.md and check it with',
    `  node_modules/.bin/tsx ${CHECKER} <draft.md>`,
  ]);
}

function checkBodyBudget(body: string): Verdict {
  const violations = validateBody(`${CHECKER_TITLE}\n\n${body}\n`);
  if (violations.length === 0) return PASS;
  const report = [
    ...violations.map(({ where, problem }) => `[pr-body] ${where}: ${problem}`),
    `[pr-body] ${String(violations.length)} violation(s) in ${CHECKER_SUBJECT}`,
  ].join('\n');
  return refuseOpenPr(`the body is outside the budget: ${report}`);
}

export const ghPrCreate: Check = {
  name: 'gh-pr-create',
  tools: PULL_REQUEST_TOOLS,
  run(input, world) {
    const call = readPullRequestCall(input, world);
    if (call === null || call.kind === 'merge') return PASS;
    if (call.body === null) return call.kind === 'create' ? refuseOpenPr(NO_BODY) : PASS;
    if ('unreadable' in call.body) return refuseOpenPr(call.body.unreadable);
    return checkBodyBudget(call.body.text);
  },
};
