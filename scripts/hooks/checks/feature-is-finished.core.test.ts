import { describe, expect, it } from 'vitest';
import type { CommandResult, HookInput, HookWorld } from '../check.core.ts';
import { PASS } from '../check.core.ts';
import { featureIsFinished } from './feature-is-finished.core.ts';

const SPEC = 'docs/features/pragma/x/spec/spec.md';
const SPEC_WITH_QUERY =
  '# X\n\n### Success\n\n| Query |\n| --- |\n| SELECT 1 |\n\n### Zero-defect\n';

const call = (name: string, input: object): object => ({
  type: 'assistant',
  message: { content: [{ type: 'tool_use', name, input }] },
});
const merge = (number: number): object =>
  call('Bash', { command: `gh api repos/o/r/pulls/${number}/merge -X PUT -f sha=abc` });
const kaizen = (prompt: string): object =>
  call('mcp__claude-code-remote__create_session', { prompt });
const KAIZEN = kaizen('Run the after-task-kaizen skill on merged PR #7.');
const CHECK = call('mcp__claude-code-remote__create_trigger', {});
const rename = (title: string): object =>
  call('mcp__claude-code-remote__set_session_title', { title });
const RENAME = rename('[Done] x');

interface Merged {
  readonly answer?: string;
  readonly status?: number;
  readonly refused?: string;
  readonly changed?: readonly string[];
  readonly spec?: string;
}

const refuse = (row: object, id: string): object[] => [
  JSON.parse(JSON.stringify(row).replace('"tool_use"', `"tool_use","id":"${id}"`)),
  { message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: true }] } },
];
const SHA = 'abc1230000000000000000000000000000000000';
const answer = (stdout: string, status = 0): CommandResult => ({ status, stdout, stderr: '' });

function judge(rows: readonly object[] | string | null, merged: Merged = {}, extra = {}) {
  const calls: string[] = [];
  const world: HookWorld = {
    projectDirectory: '/repo',
    readEnvironment: () => undefined,
    readText: (path) => {
      if (path !== '/t.jsonl' || rows === null) return null;
      return typeof rows === 'string' ? rows : rows.map((row) => JSON.stringify(row)).join('\n');
    },
    run: (command, args) => {
      calls.push([command, ...args].join(' '));
      if (args[1]?.endsWith(`/${merged.refused}`)) return answer('');
      if (command === 'gh')
        return answer(merged.answer ?? `${SHA} claude/x feat(pragma): x\n`, merged.status);
      if (args[0] === 'diff') {
        return answer((merged.changed ?? ['apps/pragma/a.ts', SPEC]).join('\n'));
      }
      return answer(args[0] === 'show' ? (merged.spec ?? SPEC_WITH_QUERY) : '');
    },
  };
  const input: HookInput = { hook_event_name: 'Stop', transcript_path: '/t.jsonl', ...extra };
  return { verdict: featureIsFinished.run(input, world), calls };
}

const block = (...missing: readonly string[]): object => ({
  kind: 'block',
  reason: [
    '[feature-is-finished] This session merged a feature, and /check-feature-success is not done. Missing:',
    ...missing,
    'Do them now, in that order. When one cannot be done here, say which and why in the reply.',
  ].join('\n'),
});
const NO_KAIZEN = '- the kaizen of #7, in a session of its own (step 5)';
const NO_CHECK = '- the scheduled success check of #7 (step 6)';
const NO_TITLE = '- the title that ends this session, after #7 (step 8)';

// @FollowsBlueprint test-pure-unit
describe('featureIsFinished', () => {
  it('runs at the end of a turn, whatever tool came last', () => {
    expect(featureIsFinished.name).toBe('feature-is-finished');
    expect(featureIsFinished.tools).toBeNull();
    expect(featureIsFinished.actions).toEqual([
      'start a session',
      'schedule a task',
      'rename a session',
    ]);
  });

  it('names each step a merged feature still lacks', () => {
    const { verdict, calls } = judge([merge(7)]);

    expect(verdict).toEqual(block(NO_KAIZEN, NO_CHECK, NO_TITLE));
    expect(calls).toEqual([
      'gh api repos/{owner}/{repo}/pulls/7 --jq select(.merged) | .merge_commit_sha + " " + .head.ref + " " + .title',
      'git fetch -q origin main',
      `git diff --name-only ${SHA}^1 ${SHA}`,
      `git show ${SHA}:${SPEC}`,
    ]);
  });

  it('passes once the three steps follow the merge', () => {
    expect(judge([merge(7), KAIZEN, CHECK, RENAME]).verdict).toBe(PASS);
  });

  it('counts no step made before the merge', () => {
    expect(judge([KAIZEN, CHECK, RENAME, merge(7)]).verdict).toEqual(
      block(NO_KAIZEN, NO_CHECK, NO_TITLE),
    );
  });

  it('counts no step whose call failed, and still counts a merge whose command did', () => {
    expect(
      judge([...refuse(merge(7), 'm'), ...refuse(KAIZEN, 'k'), CHECK, ...refuse(RENAME, 'r')])
        .verdict,
    ).toEqual(block(NO_KAIZEN, NO_TITLE));
  });

  it('reads the query under a heading that says Success figure too', () => {
    const spec = '## Success figure\n\nSELECT 1\n';

    expect(judge([merge(7), KAIZEN, RENAME], { spec }).verdict).toEqual(block(NO_CHECK));
  });

  it('counts from the last try when one merge was tried twice', () => {
    expect(judge([merge(7), RENAME, merge(7), KAIZEN, CHECK]).verdict).toEqual(block(NO_TITLE));
  });

  it.each([
    ['another pull request', kaizen('after-task-kaizen on PR #70')],
    ['no kaizen', kaizen('Fix PR #7')],
    ['no pull request', kaizen('after-task-kaizen')],
    [
      'a message',
      call('mcp__claude-code-remote__send_message', { prompt: 'after-task-kaizen #7' }),
    ],
  ])('does not take a session about %s for the kaizen', (_case, other) => {
    expect(judge([merge(7), other, CHECK, RENAME]).verdict).toEqual(block(NO_KAIZEN));
  });

  it.each(['https://github.com/o/r/pull/7', 'claude/lessons-from-pr-7'])(
    'reads the pull request of a kaizen named as %s',
    (name) => {
      const desktop = call('mcp__ccd_session__start_session', {
        prompt: `after-task-kaizen ${name}`,
      });

      expect(judge([merge(7), desktop, CHECK, RENAME]).verdict).toBe(PASS);
    },
  );

  it.each(['Pragma', 'Bloqué : ', 'Un [Done] x'])(
    'does not take « %s » for the ending',
    (title) => {
      expect(judge([merge(7), KAIZEN, CHECK, rename(title)]).verdict).toEqual(block(NO_TITLE));
    },
  );

  it.each([
    ['no Success heading', '# X\n\nSELECT 1\n'],
    ['a figure with no query', '## Success\n\n| Wall time | 300 s |\n'],
    ['a query under a later heading', '## Success\n\nnone\n\n## Notes\n\nSELECT 1\n'],
    ['a heading that only starts alike', '## Success stories\n\nSELECT 1\n'],
  ])('asks for no success check when the spec has %s', (_case, spec) => {
    expect(judge([merge(7), KAIZEN, RENAME], { spec }).verdict).toBe(PASS);
  });

  it.each(['packages/shared/a.ts', 'infra/cdk/a.ts'])('owes a kaizen for %s', (path) => {
    expect(judge([merge(7)], { changed: [path] }).verdict).toEqual(block(NO_KAIZEN, NO_TITLE));
  });

  it('owes the title and no kaizen for tooling with a spec', () => {
    const changed = ['scripts/a.ts', 'docs/apps/a.md', SPEC];

    expect(judge([merge(7), CHECK], { changed }).verdict).toEqual(block(NO_TITLE));
  });

  it('takes no other tool for the check or the title', () => {
    const note = call('mcp__claude-code-remote__send_later', { title: 'Bloqué : x' });

    expect(judge([merge(7), KAIZEN, note]).verdict).toEqual(block(NO_CHECK, NO_TITLE));
  });

  it('owes nothing for a change with neither product code nor a spec', () => {
    const changed = ['scripts/a.ts', `${SPEC}.bak`, `x/${SPEC}`];

    expect(judge([merge(7)], { changed }).verdict).toBe(PASS);
  });

  it.each([
    'docs: lessons from PR #6',
    'chore(deps): bump a',
    'chore(deps-dev): bump a',
    'build(deps): bump a',
  ])('owes nothing after « %s »', (title) => {
    expect(judge([merge(7)], { answer: `${SHA} claude/x ${title}\n` }).verdict).toBe(PASS);
  });

  it('owes no kaizen for a pull request a kaizen opened, whatever its title', () => {
    const fromKaizen = `${SHA} claude/lessons-from-pr-6 fix(meta): x\n`;

    expect(judge([merge(7)], { answer: fromKaizen, changed: ['apps/a.ts'] }).verdict).toBe(PASS);
    expect(judge([merge(7)], { answer: fromKaizen }).verdict).toEqual(block(NO_CHECK, NO_TITLE));
  });

  it.each([
    'claude/x fix: claude/lessons-from-pr-6',
    'claude/claude/lessons-from-pr-6 fix: x',
    'claude/lessons-from-pr-review fix: x',
  ])('owes a kaizen for « %s », which no kaizen opened', (line) => {
    const { verdict } = judge([merge(7), CHECK, RENAME], { answer: `${SHA} ${line}\n` });

    expect(verdict).toEqual(block(NO_KAIZEN));
  });

  it('owes every step after a title that only quotes an exempt one', () => {
    const quoting = `${SHA} claude/x fix: read docs: lessons from PR #6\n`;

    expect(judge([merge(7)], { answer: quoting }).verdict).toEqual(
      block(NO_KAIZEN, NO_CHECK, NO_TITLE),
    );
  });

  it('owes nothing when GitHub does not say the pull request is merged', () => {
    const { verdict, calls } = judge([merge(7)], { answer: '' });

    expect(verdict).toBe(PASS);
    expect(calls).toHaveLength(1);
    expect(judge([merge(7)], { answer: '{"message":"Not Found"}', status: 1 }).calls).toEqual(
      calls,
    );
  });

  it('still judges the merge that went through beside one GitHub refused', () => {
    expect(judge([merge(8), merge(7), CHECK, RENAME], { refused: '8' }).verdict).toEqual(
      block(NO_KAIZEN),
    );
  });

  it('reads nothing outside the transcript while the session has merged nothing', () => {
    const read = call('Bash', { command: 'gh api repos/o/r/pulls/7' });
    const numberless = call('Bash', { command: 'scripts/pr/merge-kaizen.sh' });

    expect(judge([read, numberless])).toEqual({ verdict: PASS, calls: [] });
  });

  it('blocks a turn once, so a step that cannot be done ends in the reply', () => {
    expect(judge([merge(7)], {}, { stop_hook_active: true })).toEqual({ verdict: PASS, calls: [] });
  });

  it('passes without a transcript, or on one it cannot read', () => {
    expect(judge([merge(7)], {}, { transcript_path: undefined }).verdict).toBe(PASS);
    expect(judge(null).verdict).toBe(PASS);
    expect(judge('not json').verdict).toBe(PASS);
  });
});
