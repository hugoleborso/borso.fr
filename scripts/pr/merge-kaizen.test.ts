import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const MERGE_KAIZEN_SCRIPT = resolve(import.meta.dirname, 'merge-kaizen.sh');
const HEAD_SHA = 'abc1234def5678';

const FAKE_GH = `#!/usr/bin/env bash
echo "gh $*" >> "$CALLS"
case "$*" in
  *"-X PUT"*) echo "[merge-kaizen] merged pull request 7 as 1234567" ;;
  *"pulls?state=open"*) printf '%s' "$FAKE_OPEN" ;;
  *check-runs*) printf '%s' "$FAKE_NOT_GREEN" ;;
  *pulls/*) printf '%s\\n' "$FAKE_PULL" ;;
esac
`;
const FAKE_GIT = `#!/usr/bin/env bash
echo "git $*" >> "$CALLS"
`;
const FAKE_PNPM = `#!/usr/bin/env bash
echo "pnpm $*" >> "$CALLS"
echo "$FAKE_FANOUT"
`;

interface PullRequestFacts {
  readonly state?: string;
  readonly mergeState?: string;
  readonly isKaizen?: boolean;
  readonly notGreen?: string;
  readonly fanout?: string;
}

const directories: string[] = [];

function mergeKaizen(argument: string | null, facts: PullRequestFacts = {}, open = '7') {
  const directory = mkdtempSync(join(tmpdir(), 'merge-kaizen-'));
  directories.push(directory);
  const fakeBin = join(directory, 'bin');
  mkdirSync(fakeBin);
  for (const [name, body] of Object.entries({ gh: FAKE_GH, git: FAKE_GIT, pnpm: FAKE_PNPM })) {
    writeFileSync(join(fakeBin, name), body);
    chmodSync(join(fakeBin, name), 0o755);
  }
  const calls = join(directory, 'calls');
  writeFileSync(calls, '');
  const pull = [
    facts.state ?? 'open',
    facts.mergeState ?? 'clean',
    HEAD_SHA,
    String(facts.isKaizen ?? true),
  ].join('\t');
  const result = spawnSync(MERGE_KAIZEN_SCRIPT, argument === null ? [] : [argument], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${fakeBin}:${process.env.PATH ?? ''}`,
      CALLS: calls,
      FAKE_PULL: pull,
      FAKE_OPEN: open,
      FAKE_NOT_GREEN: facts.notGreen ?? '',
      FAKE_FANOUT: facts.fanout ?? 'none — no application path changed.',
    },
  });
  const lines = readFileSync(calls, 'utf8').split('\n').filter(Boolean);
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, calls: lines };
}

afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

describe('merge-kaizen.sh', () => {
  it('squash-merges a green, clean kaizen pull request that deploys nothing, at its head', () => {
    const run = mergeKaizen('7');
    expect(run.status).toBe(0);
    expect(run.calls).toContain(
      `gh api -X PUT repos/hugoleborso/borso.fr/pulls/7/merge -f merge_method=squash -f sha=${HEAD_SHA} --jq "[merge-kaizen] merged pull request 7 as \\(.sha[0:9])"`,
    );
    expect(run.calls).toContain(
      `pnpm exec tsx scripts/pr/deploy-fanout.ts origin/main ${HEAD_SHA}`,
    );
  });

  it.each([
    ['carries no kaizen label', { isKaizen: false }, 'it carries no kaizen label'],
    ['is already merged', { state: 'closed' }, 'it is closed'],
    ['is not clean', { mergeState: 'unstable' }, 'merge state as unstable, not clean'],
    ['has a red check', { notGreen: 'build: failure' }, 'checks not green: build: failure'],
    [
      'deploys an application',
      { fanout: 'pragma — its synthesized output changed.' },
      'the merge deploys: pragma',
    ],
  ])('refuses a pull request that %s', (_case, facts, reason) => {
    const run = mergeKaizen('7', facts);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(reason);
    expect(run.calls.some((call) => call.includes('-X PUT'))).toBe(false);
  });

  it("merges the current branch's open pull request when given no number", () => {
    const run = mergeKaizen(null);
    expect(run.status).toBe(0);
    expect(run.calls.some((call) => call.includes('pulls/7/merge'))).toBe(true);
  });

  it('refuses when the current branch has no open pull request', () => {
    const run = mergeKaizen(null, {}, '');
    expect(run.status).toBe(2);
    expect(run.calls.some((call) => call.includes('-X PUT'))).toBe(false);
  });

  it('refuses anything but a pull request number before calling GitHub', () => {
    const run = mergeKaizen('7; echo merged');
    expect(run.status).toBe(2);
    expect(run.calls).toEqual([]);
  });
});
