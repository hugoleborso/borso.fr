// @FollowsBlueprint utils-pure-module
import { listForgottenIssues } from '../../quality/sentry-issue-numbers.core.ts';
import { isCallTo } from '../agent-actions.core.ts';
import { type Check, type HookWorld, PASS, refuse, type Verdict } from '../check.core.ts';
import { locatePullRequestCall, ON_PULL_REQUEST_CALLS } from '../pull-request-call.core.ts';
import { listToolCalls, readRows, type ToolCall } from '../transcript.core.ts';
import { readGitIn } from '../worked-checkout.core.ts';

const RULE = 'kaizen-judges-open-issues';
export const KAIZEN_TITLE = 'docs: lessons from PR';
const ISSUE = /BORSOFR-[0-9A-Z]+/u;
const ROW = /^\| (BORSOFR-[0-9A-Z]+|[0-9a-f]{8}) \| (open|repaired|closed) \| \S.* \|$/gmu;
const LATEST_STATUS =
  /\b(?:auto_)?set_(resolved\w*|unresolved|regression|ignored|escalating|ongoing)/u;
const RESOLVED = /^resolved(?!_in_pull_request)/u;
const NO_SUCH_ISSUE = /\b404\b|not found|does not exist/iu;
const EVERY_ISSUE = { query: '', sort: 'new', period: '90d' };
const OPEN_REPORTS =
  "SELECT left(id::text, 8) AS id FROM improvement WHERE status NOT IN ('shipped', 'declined')";
const REPORT = /^\{"id":"([0-9a-f]{8})"\}$/gmu;

interface SentryAnswers {
  readonly statuses: ReadonlyMap<string, 'closed' | 'open'>;
  readonly erased: ReadonlySet<string>;
  readonly newest: readonly string[] | null;
}

function readIssue({ input: { issueId, issueUrl }, answer }: ToolCall): string {
  return String(ISSUE.exec(`${String(issueId)} ${String(issueUrl)} ${answer}`.toUpperCase())?.[0]);
}

function isEveryIssue({ input }: ToolCall): boolean {
  return Object.entries(EVERY_ISSUE).every(([field, value]) => input[field] === value);
}

function readSentryAnswers(transcript: string): SentryAnswers {
  const statuses = new Map<string, 'closed' | 'open'>();
  const erased = new Set<string>();
  let newest: readonly string[] | null = null;
  for (const call of listToolCalls(readRows(transcript))) {
    if (isCallTo('list Sentry issues', call.name) && !call.hasFailed && isEveryIssue(call))
      newest = ISSUE.exec(call.answer) ?? [];
    const isReading = isCallTo('read a Sentry issue', call.name);
    if (!isReading && !isCallTo('close a Sentry issue', call.name)) continue;
    const issue = readIssue(call);
    if (call.hasFailed) {
      if (isReading && NO_SUCH_ISSUE.test(call.answer)) erased.add(issue);
      continue;
    }
    const status = isReading ? LATEST_STATUS.exec(call.answer)?.[1] : call.input['status'];
    if (!isReading && status === undefined) continue;
    statuses.set(issue, RESOLVED.test(String(status)) ? 'closed' : 'open');
  }
  return { statuses, erased, newest };
}

function findOpenReports(world: HookWorld): readonly string[] | null {
  const script = `${world.projectDirectory}/scripts/db-read.sh`;
  const { status, stdout } = world.run(script, [OPEN_REPORTS]);
  return status === 0 ? Array.from(stdout.matchAll(REPORT), ([, id]) => String(id)) : null;
}

function listFaults(
  rows: ReadonlyMap<string, string>,
  { statuses, erased, newest }: SentryAnswers,
  reports: readonly string[] | null,
): readonly string[] {
  const issues = [...rows.keys()].filter((record) => ISSUE.test(record));
  if (issues.length === 0) return ['no Sentry issue has a row.'];
  const unjudged = [
    ...listForgottenIssues(issues, newest ?? []).filter((issue) => !erased.has(issue)),
    ...(reports ?? []).filter((report) => !rows.has(report)),
  ];
  const stillOpen = [...rows]
    .filter(([, status]) => status !== 'open')
    .map(([record]) => record)
    .filter((record) =>
      ISSUE.test(record) ? statuses.get(record) !== 'closed' : reports?.includes(record),
    );
  return [
    ...(newest === null
      ? [
          'Sentry never listed its newest issue. Call search_issues with query "", sort "new" and period "90d". Without a Sentry connector, ask the operator to connect one.',
        ]
      : []),
    ...(reports === null
      ? ['production did not list the open reports of Pragma. Run scripts/db-read.sh to see why.']
      : []),
    ...(unjudged.length === 0 ? [] : [`no row for ${unjudged.join(', ')}.`]),
    ...(stillOpen.length === 0
      ? []
      : [
          `written closed or repaired, and Sentry or Pragma did not say so: ${stillOpen.join(', ')}.`,
        ]),
  ];
}

export const kaizenJudgesOpenIssues: Check = {
  name: RULE,
  ...ON_PULL_REQUEST_CALLS,
  run(input, world): Verdict {
    const located = locatePullRequestCall(input, world);
    if (located === null || located.call.kind === 'merge') return PASS;
    const { title } = located.call;
    if (title === null) return PASS;
    if ('unreadable' in title)
      return refuse(RULE, 'hid the title that says whether this is a kaizen', [title.unreadable]);
    if (!title.text.startsWith(KAIZEN_TITLE)) return PASS;
    const sweep = Array.from(title.text.matchAll(/#(\d+)/gu), ([, number]) => number).join('-');
    const inventory = `docs/features/meta/lessons-from-pr-${sweep}/inventory.md`;
    const git = readGitIn(located.directory, input, world);
    const rows = new Map(
      Array.from(
        git.run('git', ['show', `HEAD:${inventory}`]).stdout.matchAll(ROW),
        ([, record, status]) => [String(record), String(status)] as const,
      ),
    );
    const path = input.transcript_path;
    const transcript = path === undefined ? '' : (world.readText(path) ?? '');
    const faults = listFaults(rows, readSentryAnswers(transcript), findOpenReports(world));
    if (faults.length === 0) return PASS;
    return refuse(RULE, 'opened a kaizen that leaves a Sentry issue or a Pragma report unjudged', [
      ...faults,
      `A quiet issue is still open, and a merge changes no status. Give each one its row in ${inventory}, as /after-task-kaizen says under *Sentry issues* and *Pragma reports*:`,
      '  | BORSOFR-<n> or <first 8 characters of the report id> | open, repaired or closed | <the call that fails and for whom, or the commit that repaired it> |',
      'Close a repaired one with update_issue, status resolved, or save_improvement, status shipped. If that fails, its row stays open and says so.',
    ]);
  },
};
