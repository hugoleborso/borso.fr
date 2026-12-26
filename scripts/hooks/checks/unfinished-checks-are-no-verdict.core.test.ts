import { describe, expect, it } from 'vitest';
import { type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { unfinishedChecksAreNoVerdict } from './unfinished-checks-are-no-verdict.core.ts';

const UNUSED_WORLD: HookWorld = {
  projectDirectory: '/repo',
  readEnvironment: () => undefined,
  readText: () => null,
  run: () => ({ status: 0, stdout: '', stderr: '' }),
};
const READ = 'gh api repos/o/r/commits/abc/check-runs';
const HEADER = '[unfinished-checks] this read of the check runs is not a verdict yet.';
const STILL_RUNNING = `Still running: build, e2e. CI is not green until every run has completed;
say which are still going rather than calling the rest green.`;

function checksRead(page: unknown, command: unknown = READ): HookInput {
  return {
    hook_event_name: 'PostToolUse',
    tool_name: 'Bash',
    tool_input: { command },
    tool_response: { stdout: typeof page === 'string' ? page : JSON.stringify(page), stderr: '' },
  };
}

function contextOf(input: HookInput): string | null {
  const verdict = unfinishedChecksAreNoVerdict.run(input, UNUSED_WORLD);
  return verdict.kind === 'context' ? verdict.text : null;
}

const completed = (name: string) => ({ name, status: 'completed' });
const running = (name: string) => ({ name, status: 'in_progress' });

// @FollowsBlueprint test-pure-unit
describe('unfinishedChecksAreNoVerdict', () => {
  it('answers Bash only', () => {
    expect(unfinishedChecksAreNoVerdict.tools?.test('Bash')).toBe(true);
    expect(unfinishedChecksAreNoVerdict.tools?.test('mcp__github__pull_request_read')).toBe(false);
  });

  it('names the runs still going', () => {
    const page = {
      total_count: 3,
      check_runs: [completed('lint'), running('build'), running('e2e')],
    };

    expect(contextOf(checksRead(page))).toBe(`${HEADER}\n${STILL_RUNNING}`);
  });

  it.each([
    'gh api -H "Accept: application/vnd.github+json" repos/o/r/commits/abc/check-runs',
    'gh api --paginate -X GET repos/o/r/commits/abc/check-runs?per_page=100',
    'cd /work && gh  api "repos/o/r/commits/abc/check-runs"',
    "gh api -H 'Accept: a;b' repos/o/r/commits/abc/check-runs",
    'gh api -H "Accept: a;b" \'repos/o/r/commits/abc/check-runs\'',
    'gh api --jq ".check_runs | length" repos/o/r/commits/"$sha"/check-runs',
  ])('names them wherever the path sits among the arguments: %s', (command) => {
    const page = { total_count: 1, check_runs: [running('build')] };

    expect(contextOf(checksRead(page, command))).toContain('Still running: build.');
  });

  it('names a page that leaves runs out, alongside the runs still going', () => {
    const page = { total_count: 40, check_runs: [running('build'), running('e2e')] };

    expect(contextOf(checksRead(page))).toBe(
      `${HEADER}\n${STILL_RUNNING}\nThis page shows 2 of 40 runs. Read the rest (per_page up to 100, or the\nnext page) before saying anything about all of them.`,
    );
    expect(contextOf(checksRead({ total_count: 2, check_runs: [completed('lint')] }))).toBe(
      `${HEADER}\nThis page shows 1 of 2 runs. Read the rest (per_page up to 100, or the\nnext page) before saying anything about all of them.`,
    );
  });

  it('stays silent when every run on the page completed and the page holds them all', () => {
    const whole = { total_count: 2, check_runs: [completed('lint'), completed('build')] };

    expect(unfinishedChecksAreNoVerdict.run(checksRead(whole), UNUSED_WORLD)).toBe(PASS);
    expect(unfinishedChecksAreNoVerdict.run(checksRead({ check_runs: [] }), UNUSED_WORLD)).toBe(
      PASS,
    );
    expect(
      contextOf(checksRead({ total_count: 2, check_runs: [null, running('build')] })),
    ).toContain('Still running: build.');
  });

  it('stays silent on another command, and on a read it cannot parse as a page of runs', () => {
    const page = { total_count: 1, check_runs: [running('build')] };

    for (const other of [
      'gh api repos/o/r/pulls/1',
      'gh api repos/o/r/pulls/1 | grep /check-runs',
      'gh apis repos/o/r/commits/abc/check-runs',
      'gh api repos/o/r/commits/abc/check-runsets',
    ]) {
      expect(unfinishedChecksAreNoVerdict.run(checksRead(page, other), UNUSED_WORLD)).toBe(PASS);
    }
    expect(unfinishedChecksAreNoVerdict.run(checksRead(page, null), UNUSED_WORLD)).toBe(PASS);
    expect(
      unfinishedChecksAreNoVerdict.run(
        { ...checksRead(page), tool_input: undefined },
        UNUSED_WORLD,
      ),
    ).toBe(PASS);
    expect(unfinishedChecksAreNoVerdict.run(checksRead('build in_progress'), UNUSED_WORLD)).toBe(
      PASS,
    );
    expect(unfinishedChecksAreNoVerdict.run(checksRead({ check_runs: 'none' }), UNUSED_WORLD)).toBe(
      PASS,
    );
    expect(unfinishedChecksAreNoVerdict.run(checksRead([running('build')]), UNUSED_WORLD)).toBe(
      PASS,
    );
    expect(
      unfinishedChecksAreNoVerdict.run(
        { ...checksRead(page), tool_response: undefined },
        UNUSED_WORLD,
      ),
    ).toBe(PASS);
  });

  it('reads a response that is the text itself', () => {
    const page = JSON.stringify({ total_count: 1, check_runs: [running('build')] });

    expect(contextOf({ ...checksRead(page), tool_response: page })).toContain(
      'Still running: build.',
    );
  });
});
