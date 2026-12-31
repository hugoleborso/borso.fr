import { describe, expect, it } from 'vitest';
import type { HookInput, HookWorld, Verdict } from '../check.core.ts';
import { kaizenJudgesOpenIssues } from './kaizen-judges-open-issues.core.ts';

function callTool(
  id: string,
  name: string,
  input: Record<string, unknown>,
  answer: string,
  isError = false,
): string {
  const call = { type: 'tool_use', id, name, input };
  const result = { type: 'tool_result', tool_use_id: id, is_error: isError, content: answer };
  return [
    JSON.stringify({ type: 'assistant', message: { content: [call] } }),
    JSON.stringify({ type: 'user', message: { content: [result] } }),
  ].join('\n');
}

const SEARCHED = callTool(
  '1',
  'mcp__Sentry__search_issues',
  { query: 'is:unresolved', period: '90d' },
  '{"issues":[{"shortId":"BORSOFR-3"},{"shortId":"BORSOFR-2"}]}',
);
const CLOSED = callTool(
  '2',
  'mcp__0b1c2d3e-0000-0000-0000-000000000000__update_issue',
  { issueId: 'BORSOFR-2', status: 'resolved', reason: 'd4e5fea9c' },
  '{"status":"resolved"}',
);
const INVENTORY = [
  '| BORSOFR-1 | closed | #345 |',
  '| BORSOFR-2 | repaired | d4e5fea9c answers 400 |',
  '| BORSOFR-3 | open | the read is still refused to a phone |',
].join('\n');
const TITLE = 'docs: lessons from PR #505';
const PATH = 'docs/features/meta/lessons-from-pr-505/inventory.md';

interface Sweep {
  readonly inventory?: string;
  readonly transcript?: string | null;
  readonly command?: string;
  readonly hasPath?: boolean;
}

function open({
  inventory = INVENTORY,
  transcript = `${SEARCHED}\n${CLOSED}`,
  command = `gh api repos/o/r/pulls -X POST -f head=h -f base=main -f title='${TITLE}' -f body=b`,
  hasPath = transcript !== null,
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
      return { status: 0, stdout: inventory, stderr: '' };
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

function create(title: string): string {
  return `gh api repos/o/r/pulls -X POST -f head=h -f base=main${title} -f body=b`;
}

function readFaults(sweep: Sweep): string {
  const { verdict } = open(sweep);
  return verdict.kind === 'refuse' ? verdict.lines.slice(0, -3).join('\n') : verdict.kind;
}

// @FollowsBlueprint test-pure-unit
describe('kaizenJudgesOpenIssues', () => {
  it('lets through a kaizen that judged each issue and closed the repaired one', () => {
    const { verdict, commands } = open({});
    expect(verdict.kind).toBe('pass');
    expect(commands).toEqual([`git show HEAD:${PATH}`]);
  });

  it('refuses a kaizen that never read Sentry, and says how to answer', () => {
    expect(open({ inventory: '', transcript: '' }).verdict).toEqual({
      kind: 'refuse',
      rule: 'kaizen-judges-open-issues',
      summary: 'opened a kaizen that leaves Sentry issues unjudged',
      lines: [
        '[kaizen-judges-open-issues] no search_issues call answered. Without a Sentry connector in the session, ask the operator to connect one.',
        `[kaizen-judges-open-issues] A quiet issue is still open. Give each one its row in ${PATH}, as /after-task-kaizen says under *Sentry issues*:`,
        '[kaizen-judges-open-issues]   | BORSOFR-<n> | open, repaired or closed | <the call that fails and for whom, or the commit that repaired it> |',
        '[kaizen-judges-open-issues] Close each repaired one with update_issue, status resolved. If Sentry refuses, its row stays open and says so.',
      ],
    });
  });

  it('counts a search that failed, or a call without a transcript, as no reading', () => {
    const failed = callTool('1', 'mcp__Sentry__search_issues', {}, 'API error (401)', true);
    for (const transcript of [failed, null]) {
      expect(readFaults({ inventory: '| BORSOFR-1 | closed | #345 |', transcript })).toBe(
        '[kaizen-judges-open-issues] no search_issues call answered. Without a Sentry connector in the session, ask the operator to connect one.',
      );
    }
  });

  it('reads no file when the call names no transcript', () => {
    const { verdict, filesRead } = open({ transcript: null });
    expect([verdict.kind, filesRead]).toEqual(['refuse', []]);
  });

  it('counts a transcript it cannot open as no reading', () => {
    expect(readFaults({ transcript: null, hasPath: true })).toBe(
      [
        '[kaizen-judges-open-issues] no search_issues call answered. Without a Sentry connector in the session, ask the operator to connect one.',
        '[kaizen-judges-open-issues] repaired, and still open in Sentry: BORSOFR-2.',
      ].join('\n'),
    );
  });

  it('names the quiet issue whose number is skipped, and the listed one past the last row, once each', () => {
    const inventory = '| BORSOFR-2 | open | it still fails |';
    expect(readFaults({ inventory, transcript: `${SEARCHED}\n${SEARCHED}` })).toBe(
      '[kaizen-judges-open-issues] no row for BORSOFR-1, BORSOFR-3.',
    );
  });

  it('names an issue both skipped and listed once', () => {
    const inventory = '| BORSOFR-1 | closed | #345 |\n| BORSOFR-3 | open | it fails |';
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

  it('names every repaired issue left open in Sentry', () => {
    const inventory = INVENTORY.replace('| open |', '| repaired |');
    expect(readFaults({ inventory, transcript: SEARCHED })).toBe(
      '[kaizen-judges-open-issues] repaired, and still open in Sentry: BORSOFR-2, BORSOFR-3.',
    );
  });

  it.each([
    ['no call', ''],
    [
      'a refused call',
      callTool(
        '2',
        'mcp__Sentry__update_issue',
        { issueId: 'BORSOFR-2', status: 'resolved' },
        'no',
        true,
      ),
    ],
    [
      'another status',
      callTool('2', 'mcp__Sentry__update_issue', { issueId: 'BORSOFR-2', status: 'ignored' }, 'ok'),
    ],
    [
      'another tool',
      callTool(
        '2',
        'mcp__Sentry__get_issue_details',
        { issueId: 'BORSOFR-2', status: 'resolved' },
        'ok',
      ),
    ],
  ])('refuses a repaired issue left open in Sentry: %s', (_case, call) => {
    expect(readFaults({ transcript: `${SEARCHED}\n${call}` })).toBe(
      '[kaizen-judges-open-issues] repaired, and still open in Sentry: BORSOFR-2.',
    );
  });

  it('leaves every other pull request and call alone', () => {
    for (const command of [
      create(" -f title='fix: x'"),
      create(" -f title='x docs: lessons from PR #505'"),
      create(''),
      create(' -f title="$TITLE"'),
      'git push',
      `gh api repos/o/r/pulls/3 -X PATCH -f title='${TITLE}'`,
    ]) {
      const { verdict, commands } = open({ command, inventory: '', transcript: '' });
      expect([verdict.kind, commands]).toEqual(['pass', []]);
    }
  });
});
