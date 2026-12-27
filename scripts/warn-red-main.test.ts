import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = resolve(import.meta.dirname, 'warn-red-main.sh');
const FAKE_GH = `#!/usr/bin/env bash
case "$2" in
  */full-suite.yml/*) answer=$FULL_SUITE ;;
  */deploy.yml/*) answer=$DEPLOY ;;
  *) answer='[{"number":9,"title":"Fix it"}]' ;;
esac
[ -n "$answer" ] || exit 1
printf '%s' "$answer" | jq -r "$4"
`;

const directories: string[] = [];

function buildRuns(...conclusions: readonly (string | null)[]): string {
  const runs = conclusions.map((conclusion, index) => ({
    status: conclusion === null ? 'in_progress' : 'completed',
    conclusion,
    html_url: `https://run/${index}`,
    head_commit: { message: `commit ${index}\n\nbody` },
  }));
  return JSON.stringify({ workflow_runs: runs });
}

function warn(fullSuite: string, deploy: string): string[] {
  const directory = mkdtempSync(join(tmpdir(), 'red-main-'));
  directories.push(directory);
  writeFileSync(join(directory, 'gh'), FAKE_GH);
  chmodSync(join(directory, 'gh'), 0o755);
  const printed = execFileSync(SCRIPT, {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${directory}:${process.env['PATH']}`,
      FULL_SUITE: fullSuite,
      DEPLOY: deploy,
    },
  });
  return printed.split('\n').filter((line) => line !== '');
}

const GREEN = buildRuns('success', 'failure');

describe('warn-red-main.sh', () => {
  afterEach(() => {
    for (const directory of directories.splice(0)) rmSync(directory, { recursive: true });
  });

  it('says nothing while the last run of both workflows passed', () => {
    expect(warn(GREEN, GREEN)).toEqual([]);
  });

  it('names a red deploy, the commit that broke it and the open pull requests', () => {
    expect(warn(GREEN, buildRuns('failure', 'failure', 'success'))).toEqual([
      '[install-repo-deps] WARN: main is red, deploy failed at https://run/0, red since "commit 1". Fix it in its own pull request first, unless an open one already does: #9 Fix it.',
    ]);
  });

  it('reads the last finished run while a newer one is still going', () => {
    const [line, ...others] = warn(buildRuns(null, 'failure', 'success'), GREEN);

    expect(line).toContain('full-suite failed at https://run/1');
    expect(line).toContain('the run of a later commit has not finished');
    expect(others).toEqual([]);
  });

  it('lets the session start when GitHub does not answer', () => {
    expect(warn('', '')).toEqual([]);
  });
});
