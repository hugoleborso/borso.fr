// @FollowsBlueprint utils-pure-module
import { listForgottenIssues } from '../../quality/sentry-issue-numbers.core.ts';
import { isCallTo } from '../agent-actions.core.ts';
import { type Check, PASS, refuse, type Verdict } from '../check.core.ts';
import { locatePullRequestCall, ON_PULL_REQUEST_CALLS } from '../pull-request-call.core.ts';
import { listToolCalls, readRows } from '../transcript.core.ts';
import { readGitIn } from '../worked-checkout.core.ts';

const RULE = 'kaizen-judges-open-issues';
const UNREAD =
  'no search_issues call answered. Without a Sentry connector in the session, ask the operator to connect one.';
const LESSONS = /^docs: lessons from PR #(\d+)/u;
const LISTED = /shortId[\\":\s]+(BORSOFR-[0-9A-Z]+)/gu;
const ROW = /^\| (BORSOFR-[0-9A-Z]+) \| (open|repaired|closed) \| \S.* \|$/gmu;

export const kaizenJudgesOpenIssues: Check = {
  name: RULE,
  ...ON_PULL_REQUEST_CALLS,
  run(input, world): Verdict {
    const located = locatePullRequestCall(input, world);
    if (located?.call.kind !== 'create') return PASS;
    const { title } = located.call;
    const lessons = title !== null && 'text' in title ? LESSONS.exec(title.text) : null;
    if (lessons === null) return PASS;
    const inventory = `docs/features/meta/lessons-from-pr-${String(lessons[1])}/inventory.md`;
    const git = readGitIn(located.directory, input, world);
    const rows = Array.from(
      git.run('git', ['show', `HEAD:${inventory}`]).stdout.matchAll(ROW),
      ([, issue, status]) => ({ issue: String(issue), status }),
    );
    const path = input.transcript_path;
    const transcript = path === undefined ? '' : (world.readText(path) ?? '');
    const calls = listToolCalls(readRows(transcript)).filter(({ hasFailed }) => !hasFailed);
    const listed = Array.from(transcript.matchAll(LISTED), ([, issue]) => String(issue));
    const judged = rows.map(({ issue }) => issue);
    const unjudged = listForgottenIssues({ open: judged, closed: [] }).concat(
      [...new Set(listed)].filter((issue) => !judged.includes(issue)),
    );
    const resolved = new Set(
      calls
        .filter(
          ({ name, input: { status } }) =>
            isCallTo('close a Sentry issue', name) && status === 'resolved',
        )
        .map(({ input: { issueId } }) => issueId),
    );
    const unclosed = rows
      .filter(({ issue, status }) => status === 'repaired' && !resolved.has(issue))
      .map(({ issue }) => issue);
    const faults = [
      ...(calls.some(({ name }) => isCallTo('list the Sentry issues', name)) ? [] : [UNREAD]),
      ...(unjudged.length === 0 ? [] : [`no row for ${[...new Set(unjudged)].join(', ')}.`]),
      ...(unclosed.length === 0
        ? []
        : [`repaired, and still open in Sentry: ${unclosed.join(', ')}.`]),
    ];
    if (faults.length === 0) return PASS;
    return refuse(RULE, 'opened a kaizen that leaves Sentry issues unjudged', [
      ...faults,
      `A quiet issue is still open. Give each one its row in ${inventory}, as /after-task-kaizen says under *Sentry issues*:`,
      '  | BORSOFR-<n> | open, repaired or closed | <the call that fails and for whom, or the commit that repaired it> |',
      'Close each repaired one with update_issue, status resolved. If Sentry refuses, its row stays open and says so.',
    ]);
  },
};
