import { describe, expect, it } from 'vitest';
import {
  JOB_BUDGET_SECONDS,
  JOB_LIMIT_SECONDS,
  type JobRun,
  judgeJobTime,
  measureJobTimes,
} from './ci-job-times.core';

const STARTED = Date.parse('2026-12-20T10:00:00Z');

function ranFor(seconds: number, changes: Partial<JobRun> = {}): JobRun {
  return {
    name: 'build',
    conclusion: 'success',
    started_at: new Date(STARTED).toISOString(),
    completed_at: new Date(STARTED + seconds * 1000).toISOString(),
    steps: [{ conclusion: 'success' }],
    ...changes,
  };
}

function eachRun(seconds: readonly number[]): JobRun[][] {
  return seconds.map((one) => [ranFor(one)]);
}

// @FollowsBlueprint test-pure-unit
describe('measureJobTimes', () => {
  it('takes the middle of the runs, which one slow runner does not move', () => {
    expect(measureJobTimes(eachRun([130, 900, 100, 110, 120]))).toEqual([
      { job: 'build', medianSeconds: 120, runs: 5 },
    ]);
  });

  it('takes the mean of the two middle runs when their count is even', () => {
    expect(measureJobTimes(eachRun([110, 120, 9, 100, 130, 200]))[0]?.medianSeconds).toBe(115);
  });

  it('reads the last ten runs and none before', () => {
    const runs = eachRun([
      ...Array.from({ length: 10 }, () => 100),
      ...Array.from({ length: 30 }, () => 900),
    ]);
    expect(measureJobTimes(runs)).toEqual([{ job: 'build', medianSeconds: 100, runs: 10 }]);
  });

  it('gives no verdict on fewer than five runs', () => {
    expect(measureJobTimes(eachRun([400, 400, 400, 400]))).toEqual([]);
  });

  it('leaves out the runs in which the paths filter skipped the steps', () => {
    const idle = [ranFor(20, { steps: [{ conclusion: 'skipped' }] })];
    const runs = [...Array.from({ length: 9 }, () => idle), ...eachRun([400, 410, 420, 430, 440])];
    expect(measureJobTimes(runs)).toEqual([{ job: 'build', medianSeconds: 420, runs: 5 }]);
  });

  it('keeps the slowest shard of each run, under one name', () => {
    const run = [
      ranFor(50, { name: 'mutation (1/3)', steps: [] }),
      ranFor(90, { name: 'mutation (2/3)' }),
      ranFor(70, { name: 'mutation (3/3)' }),
      ranFor(10, { name: 'app-tests (pragma)' }),
    ];
    expect(measureJobTimes([run, run, run, run, run])).toEqual([
      { job: 'mutation', medianSeconds: 90, runs: 5 },
      { job: 'app-tests (pragma)', medianSeconds: 10, runs: 5 },
    ]);
  });

  it.each([
    ['skipped', { conclusion: 'skipped' }],
    ['never started', { started_at: null }],
    ['not ended', { completed_at: null }],
  ])('leaves out a job that was %s', (_what, changes) => {
    const run = [ranFor(400, changes)];
    expect(measureJobTimes([run, run, run, run, run])).toEqual([]);
  });
});

describe('judgeJobTime', () => {
  it.each([
    [JOB_BUDGET_SECONDS, 'within the budget'],
    [JOB_BUDGET_SECONDS + 1, 'over the budget'],
    [JOB_LIMIT_SECONDS, 'over the budget'],
    [JOB_LIMIT_SECONDS + 1, 'over the limit'],
  ])('answers for a median of %i s', (medianSeconds, verdict) => {
    expect(judgeJobTime({ job: 'build', medianSeconds, runs: 10 })).toBe(verdict);
  });

  it('leaves a fifth over the budget before it stops main', () => {
    expect([JOB_BUDGET_SECONDS, JOB_LIMIT_SECONDS]).toEqual([280, 336]);
  });
});
