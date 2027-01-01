// @FollowsBlueprint utils-pure-module
import { validatePullRequest } from '../../pr/pr-body.core.ts';
import { type Check, PASS, refuse, type Verdict } from '../check.core.ts';
import {
  ON_PULL_REQUEST_CALLS,
  locatePullRequestCall,
  type TextReading,
} from '../pull-request-call.core.ts';
import { readGitIn } from '../worked-checkout.core.ts';

const RULE = 'open-pr';
const CHECKER = 'scripts/pr/check-pr-body.ts';
const CHECKER_SUBJECT = 'the title and body';
const NO_BODY = 'the pull request carries no body, and one without a body is rejected.';

function refuseOpenPr(reason: string): Verdict {
  return refuse(RULE, `refused a pull request body: ${reason}`, [
    reason,
    'Fill .claude/skills/open-pr/template.md into the body file you post, and check it with',
    `  node_modules/.bin/tsx ${CHECKER} <body.md> --title '<title>'`,
  ]);
}

function checkBudget(title: TextReading | null, body: string): Verdict {
  const violations = validatePullRequest(
    title !== null && 'text' in title ? title.text : null,
    body,
  );
  if (violations.length === 0) return PASS;
  const report = [
    ...violations.map(({ where, problem }) => `[pr-body] ${where}: ${problem}`),
    `[pr-body] ${String(violations.length)} violation(s) in ${CHECKER_SUBJECT}`,
  ].join('\n');
  return refuseOpenPr(`the pull request is outside the budget: ${report}`);
}

export const ghPrCreate: Check = {
  name: 'gh-pr-create',
  ...ON_PULL_REQUEST_CALLS,
  run(input, world) {
    const located = locatePullRequestCall(input, world);
    if (located === null || located.call.kind === 'merge') return PASS;
    const { call, directory } = located;
    if (call.body === null) return call.kind === 'create' ? refuseOpenPr(NO_BODY) : PASS;
    if ('unreadable' in call.body) return refuseOpenPr(call.body.unreadable);
    const budget = checkBudget(call.title, call.body.text);
    if (budget.kind === 'refuse' || call.kind !== 'create') return budget;
    const status = readGitIn(directory, input, world).run('git', ['status', '--porcelain']);
    if (status.stdout === '') return PASS;
    return refuse(RULE, 'opened a pull request over uncommitted changes', [
      'A commit pushed after the pull request opens cancels its first CI run and starts another.',
      'Commit and push these first, in a call of their own:',
      status.stdout.trimEnd(),
    ]);
  },
};
