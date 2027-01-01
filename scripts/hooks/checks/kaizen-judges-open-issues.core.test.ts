import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { HookInput, HookWorld, Verdict } from '../check.core.ts';
import { KAIZEN_TITLE, kaizenJudgesOpenIssues } from './kaizen-judges-open-issues.core.ts';

const REPOSITORY = resolve(import.meta.dirname, '../../..');

function callTool(
  name: string,
  input: Record<string, unknown>,
  answer: string,
  isError = false,
): string {
  const id = JSON.stringify([name, input, answer]);
  const call = { type: 'tool_use', id, name, input };
  const result = { type: 'tool_result', tool_use_id: id, is_error: isError, content: answer };
  return [
    JSON.stringify({ type: 'assistant', message: { content: [call] } }),
    JSON.stringify({ type: 'user', message: { content: [result] } }),
  ].join('\n');
}

const READ = 'mcp__Sentry__get_issue_activity';
const UPDATE = 'mcp__0b1c2d3e-0000-0000-0000-000000000000__update_issue';
const FEED = {
  opened: '{"activity":[{"type":"first_seen"}]}',
  resolved:
    '{"activity":[{"type":"note"},{"type":"set_resolved_in_release"},{"type":"set_unresolved"}]}',
};
const read = (issue: string, answer: string): string => callTool(READ, { issueId: issue }, answer);
const miss = (
  issue: string,
  answer = 'API error (404): The requested resource does not exist',
): string => callTool(READ, { issueId: issue }, answer, true);
const close = (input: Record<string, unknown>): string =>
  callTool(UPDATE, { status: 'resolved', ...input }, '{"current":{"status":"resolved"}}');

const EVERY_ISSUE = { query: '', sort: 'new', period: '90d' };
const list = (
  issues: readonly string[],
  input: Record<string, unknown> = EVERY_ISSUE,
  isError = false,
): string => {
  const answer = JSON.stringify({ issues: issues.map((shortId) => ({ shortId })) });
  return callTool('mcp__Sentry__search_issues', input, answer, isError);
};

const ONE_CLOSED = read('BORSOFR-1', FEED.resolved);
const TWO_CLOSED = close({ issueId: 'BORSOFR-2' });
const LAST = [read('BORSOFR-3', FEED.opened), list(['BORSOFR-3', 'BORSOFR-1'])].join('\n');
const ANSWERED = [ONE_CLOSED, TWO_CLOSED, LAST].join('\n');
const REPORT = '882deba5';
const INVENTORY = [
  '| BORSOFR-1 | closed | #345 |',
  '| BORSOFR-2 | repaired | d4e5fea9c answers 400 |',
  '| BORSOFR-3 | open | the read is still refused to a phone |',
  `| ${REPORT} | open | nobody built it |`,
].join('\n');
const TITLE = 'docs: lessons from PR #505';
const PATH = 'docs/features/meta/lessons-from-pr-505/inventory.md';
const NOT_LISTED =
  '[kaizen-judges-open-issues] Sentry never listed its newest issue. Call search_issues with query "", sort "new" and period "90d". Without a Sentry connector, ask the operator to connect one.';
const NOT_SAID =
  '[kaizen-judges-open-issues] written closed or repaired, and Sentry or Pragma did not say so:';

interface Sweep {
  readonly inventory?: string;
  readonly transcript?: string | null;
  readonly command?: string;
  readonly hasPath?: boolean;
  readonly reports?: { readonly status: number; readonly stdout: string };
}

function create(title: string): string {
  return `gh api repos/o/r/pulls -X POST -f head=h -f base=main${title} -f body=b`;
}

function open({
  inventory = INVENTORY,
  transcript = ANSWERED,
  command = create(` -f title='${TITLE}'`),
  hasPath = transcript !== null,
  reports = { status: 0, stdout: `[db:read] pragma\n{"id":"${REPORT}"}\n[db:read] 1 row(s)\n` },
}: Sweep): { verdict: Verdict; commands: string[]; filesRead: string[] } {
  const commands: string[] = [];
  const filesRead: string[] = [];
  const world: HookWorld = {
    projectDirectory: '/repository',
    readEnvironment: () => undefined,
    readText: (path) => {
      filesRead.push(path);
      return transcript;
    },
    run: (name, args) => {
      commands.push([name, ...args].join(' '));
      return name === 'git'
        ? { status: 0, stdout: inventory, stderr: '' }
        : { ...reports, stderr: '' };
    },
  };
  const input: HookInput = {
    hook_event_name: 'PreToolUse',
    tool_name: 'Bash',
    tool_input: { command },
    ...(hasPath ? { transcript_path: '/session.jsonl' } : {}),
  };
  return { verdict: kaizenJudgesOpenIssues.run(input, world), commands, filesRead };
}

function readFaults(sweep: Sweep): string {
  const { verdict } = open(sweep);
  return verdict.kind === 'refuse' ? verdict.lines.slice(0, -3).join('\n') : verdict.kind;
}

// @FollowsBlueprint test-pure-unit
describe('kaizenJudgesOpenIssues', () => {
  it('lets through a kaizen whose every row says what Sentry and Pragma say', () => {
    const { verdict, commands } = open({});
    expect(verdict.kind).toBe('pass');
    expect(commands).toEqual([
      `git show HEAD:${PATH}`,
      "/repository/scripts/db-read.sh SELECT left(id::text, 8) AS id FROM improvement WHERE status NOT IN ('shipped', 'declined')",
    ]);
  });

  it('refuses a kaizen that judged no Sentry issue, and says how to answer', () => {
    expect(open({ inventory: '', transcript: '' }).verdict).toEqual({
      kind: 'refuse',
      rule: 'kaizen-judges-open-issues',
      summary: 'opened a kaizen that leaves a Sentry issue or a Pragma report unjudged',
      lines: [
        '[kaizen-judges-open-issues] no Sentry issue has a row.',
        `[kaizen-judges-open-issues] A quiet issue is still open, and a merge changes no status. Give each one its row in ${PATH}, as /after-task-kaizen says under *Sentry issues* and *Pragma reports*:`,
        '[kaizen-judges-open-issues]   | BORSOFR-<n> or <first 8 characters of the report id> | open, repaired or closed | <the call that fails and for whom, or the commit that repaired it> |',
        '[kaizen-judges-open-issues] Close a repaired one with update_issue, status resolved, or save_improvement, status shipped. If that fails, its row stays open and says so.',
      ],
    });
  });

  it.each([
    ['nobody asked', ''],
    ['404 taken for the end of the list', miss('BORSOFR-4')],
    ['the unresolved ones alone', list(['BORSOFR-3'], { sort: 'new', period: '90d' })],
    ['one application alone', list(['BORSOFR-3'], { ...EVERY_ISSUE, query: 'app:pragma' })],
    ['a week alone', list([], { ...EVERY_ISSUE, period: '7d' })],
    ['another order', list(['BORSOFR-1'], { ...EVERY_ISSUE, sort: 'date' })],
    ['a refused search', list(['BORSOFR-3'], EVERY_ISSUE, true)],
  ])('refuses rows that may stop before the newest issue: %s', (_case, last) => {
    const transcript = [ONE_CLOSED, TWO_CLOSED, last].join('\n');
    expect(readFaults({ transcript })).toBe(NOT_LISTED);
  });

  it('names the issues that follow an erased one, and asks no row for the erased one', () => {
    const erased = [ANSWERED, miss('BORSOFR-4'), list(['BORSOFR-6', 'BORSOFR-3'])].join('\n');
    expect(readFaults({ transcript: erased })).toBe(
      '[kaizen-judges-open-issues] no row for BORSOFR-5, BORSOFR-6.',
    );
    const inventory = `${INVENTORY}\n| BORSOFR-5 | open | x |\n| BORSOFR-6 | open | x |`;
    expect(readFaults({ transcript: erased, inventory })).toBe('pass');
  });

  it.each([
    ['another error', miss('BORSOFR-4', 'API error (401)')],
    [
      'the 404 of another call',
      callTool(UPDATE, { issueId: 'BORSOFR-4', status: 'resolved' }, '404', true),
    ],
  ])('takes no issue as erased from %s', (_case, call) => {
    const transcript = [ANSWERED, call, list(['BORSOFR-4'])].join('\n');
    expect(readFaults({ transcript })).toBe('[kaizen-judges-open-issues] no row for BORSOFR-4.');
  });

  it('lets a kaizen through when Sentry saw no issue for ninety days', () => {
    expect(readFaults({ transcript: [ONE_CLOSED, TWO_CLOSED, list([])].join('\n') })).toBe('pass');
  });

  it('reads no file when the call names no transcript, and none it cannot open', () => {
    const inventory = '| BORSOFR-3 | open | x |';
    const { verdict, filesRead } = open({ transcript: null, inventory });
    expect([verdict.kind, filesRead]).toEqual(['refuse', []]);
    expect(readFaults({ transcript: null, hasPath: true, inventory })).toContain(NOT_LISTED);
  });

  it('names the quiet issue whose number is skipped', () => {
    const inventory = INVENTORY.replace('| BORSOFR-2 | repaired | d4e5fea9c answers 400 |\n', '');
    expect(readFaults({ inventory })).toBe('[kaizen-judges-open-issues] no row for BORSOFR-2.');
  });

  it.each([
    '| BORSOFR-1 | closed |  |',
    '| BORSOFR-1 | quiet | nothing for a week |',
    'x | BORSOFR-1 | closed | #345 |',
    '| BORSOFR-1 | closed | #345 | x',
  ])('takes no row without a status and its evidence: %s', (row) => {
    const inventory = INVENTORY.replace('| BORSOFR-1 | closed | #345 |', row);
    expect(readFaults({ inventory })).toBe('[kaizen-judges-open-issues] no row for BORSOFR-1.');
  });

  it.each(['closed', 'repaired'])(
    'refuses a quiet issue written closed while Sentry says it is open: %s',
    (status) => {
      const inventory = INVENTORY.replace('| open | the read', `| ${status} | the read`);
      expect(readFaults({ inventory })).toBe(`${NOT_SAID} BORSOFR-3.`);
    },
  );

  it('names each record written closed that nobody closed', () => {
    const inventory = INVENTORY.replaceAll('| open |', '| closed |');
    expect(readFaults({ inventory })).toBe(`${NOT_SAID} BORSOFR-3, ${REPORT}.`);
  });

  it.each([
    ['no call', ''],
    ['a refused call', callTool(UPDATE, { issueId: 'BORSOFR-2', status: 'resolved' }, 'no', true)],
    ['another status', callTool(UPDATE, { issueId: 'BORSOFR-2', status: 'ignored' }, 'ok')],
    ['another change', callTool(UPDATE, { issueId: 'BORSOFR-2', priority: 'low' }, 'ok')],
    [
      'another tool',
      callTool('mcp__Sentry__get_issue_details', { issueId: 'BORSOFR-2' }, 'set_resolved'),
    ],
    [
      'a tool of another service',
      callTool('mcp__Linear__update_ticket', { issueId: 'BORSOFR-2', status: 'resolved' }, 'ok'),
    ],
    ['a call that names no issue', close({ issueUrl: 'https://x/issues/9/' })],
    ['a pull request not merged yet', read('BORSOFR-2', '{"type":"set_resolved_in_pull_request"}')],
    ['a silenced one', read('BORSOFR-2', '{"type":"set_ignored"}')],
    [
      'one that came back',
      `${TWO_CLOSED}\n${read('BORSOFR-2', '{"type":"set_regression"},{"type":"set_resolved"}')}`,
    ],
    [
      'one still going on',
      read('BORSOFR-2', '{"type":"auto_set_ongoing"},{"type":"set_resolved"}'),
    ],
  ])('refuses a repaired issue left open in Sentry: %s', (_case, call) => {
    const transcript = [ONE_CLOSED, call, LAST].join('\n');
    expect(readFaults({ transcript })).toBe(`${NOT_SAID} BORSOFR-2.`);
  });

  it.each([
    ['its address', close({ issueUrl: 'https://borsofr.sentry.io/issues/BORSOFR-2' })],
    ['its number in lower case', close({ issueId: 'borsofr-2' })],
    [
      'an address without its number',
      callTool(
        UPDATE,
        { issueUrl: 'https://x/issues/9/', status: 'resolved' },
        '{"issueId":"BORSOFR-2"}',
      ),
    ],
    ['the next release', close({ issueId: 'BORSOFR-2', status: 'resolvedInNextRelease' })],
    [
      'a close followed by another change',
      [TWO_CLOSED, callTool(UPDATE, { issueId: 'BORSOFR-2', priority: 'low' }, 'ok')].join('\n'),
    ],
  ])('accepts a repaired issue closed by %s', (_case, call) => {
    expect(readFaults({ transcript: [ONE_CLOSED, call, LAST].join('\n') })).toBe('pass');
  });

  it('refuses a Pragma report without a row, or repaired and not marked shipped', () => {
    const row = `| ${REPORT} | open | nobody built it |`;
    expect(readFaults({ inventory: INVENTORY.replace(row, '') })).toBe(
      `[kaizen-judges-open-issues] no row for ${REPORT}.`,
    );
    const repaired = { inventory: INVENTORY.replace(row, `| ${REPORT} | repaired | 9bc2d78d6 |`) };
    expect(readFaults(repaired)).toBe(`${NOT_SAID} ${REPORT}.`);
    expect(readFaults({ ...repaired, reports: { status: 0, stdout: '' } })).toBe('pass');
  });

  it('counts a production read that failed as no reading', () => {
    const reports = { status: 1, stdout: '' };
    const notRead =
      '[kaizen-judges-open-issues] production did not list the open reports of Pragma. Run scripts/db-read.sh to see why.';
    const inventory = INVENTORY.replace(`| ${REPORT} | open |`, `| ${REPORT} | repaired |`);
    expect(readFaults({ reports })).toBe(notRead);
    expect(readFaults({ reports, inventory })).toBe(notRead);
  });

  it('reads the kaizen of several pull requests, and one renamed after it was opened', () => {
    for (const command of [
      create(" -f title='docs: lessons from PRs #494 and #496'"),
      "gh api repos/o/r/pulls/3 -X PATCH -f title='docs: lessons from PRs #494 and #496'",
    ]) {
      const { verdict, commands } = open({ command, transcript: '' });
      expect(verdict.kind).toBe('refuse');
      expect(commands[0]).toBe(
        'git show HEAD:docs/features/meta/lessons-from-pr-494-496/inventory.md',
      );
    }
  });

  it('refuses a title it cannot read, which can hide a kaizen', () => {
    const { verdict } = open({ command: create(' -f title="docs: lessons from PR #$N"') });
    expect(verdict).toMatchObject({
      kind: 'refuse',
      summary: 'hid the title that says whether this is a kaizen',
      lines: [expect.stringContaining('the title field is a shell expansion')],
    });
  });

  it.each(['gh pr create --fill --body b', 'gh pr create --body b', create('')])(
    'refuses a pull request opened without its title: %s',
    (command) => {
      const { verdict } = open({ command });
      expect(verdict).toMatchObject({
        kind: 'refuse',
        lines: [expect.stringContaining('the call names no title')],
      });
    },
  );

  it('reads the title kaizen-merge.yml and merge-kaizen.sh select a kaizen by', () => {
    const workflow = readFileSync(
      resolve(REPOSITORY, '.github/workflows/kaizen-merge.yml'),
      'utf8',
    );
    const script = readFileSync(resolve(REPOSITORY, 'scripts/pr/merge-kaizen.sh'), 'utf8');
    expect(workflow).toContain(`select(.title | startswith("${KAIZEN_TITLE}"))][0]`);
    expect(script).toContain(`[[ "$title" == '${KAIZEN_TITLE}'* ]] ||`);
  });

  it('leaves every other pull request and call alone', () => {
    for (const command of [
      create(" -f title='fix: x'"),
      create(" -f title='x docs: lessons from PR #505'"),
      'git push',
      'gh api repos/o/r/pulls/3 -X PATCH -f body=b',
      'gh api repos/o/r/pulls/3/merge -X PUT',
    ]) {
      const { verdict, commands } = open({ command, inventory: '', transcript: '' });
      expect([verdict.kind, commands]).toEqual(['pass', []]);
    }
  });
});
