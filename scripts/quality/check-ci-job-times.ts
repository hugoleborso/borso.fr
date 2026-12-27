#!/usr/bin/env tsx

import { execFileSync } from 'node:child_process';
import {
  JOB_BUDGET_SECONDS,
  JOB_LIMIT_SECONDS,
  type JobRun,
  judgeJobTime,
  measureJobTimes,
} from './ci-job-times.core';

const RUNS_READ = 40;
const WORKFLOW = '.github/workflows/ci.yml';

function run(command: string, args: readonly string[]): string {
  return execFileSync(command, args, { encoding: 'utf8' }).trim();
}

const since = run('git', ['log', '-1', '--first-parent', '--format=%cI', '--', WORKFLOW]);
const query = new URLSearchParams({
  event: 'pull_request',
  status: 'success',
  per_page: String(RUNS_READ),
  created: `>=${since}`,
});
const runIds = run('gh', [
  'api',
  `repos/{owner}/{repo}/actions/workflows/ci.yml/runs?${query.toString()}`,
  '--jq',
  '.workflow_runs[].id',
]);
const runs = runIds
  .split('\n')
  .filter((id) => id !== '')
  .map((id): JobRun[] =>
    JSON.parse(
      run('gh', [
        'api',
        `repos/{owner}/{repo}/actions/runs/${id}/jobs?per_page=100`,
        '--jq',
        '.jobs',
      ]),
    ),
  );

const times = measureJobTimes(runs);
console.log(
  `[check-ci-job-times] ${runs.length} green run(s) since ${WORKFLOW} last changed, on ${since}`,
);
for (const time of times) {
  const line = `${time.job}: median ${Math.round(time.medianSeconds)} s over ${time.runs} runs`;
  const verdict = judgeJobTime(time);
  if (verdict === 'over the limit') {
    console.log(`::error::${line}, past the ${JOB_LIMIT_SECONDS} s limit of standard 14`);
    process.exitCode = 1;
  } else if (verdict === 'over the budget')
    console.log(`::warning::${line}, past the ${JOB_BUDGET_SECONDS} s budget of standard 14`);
  else console.log(line);
}
