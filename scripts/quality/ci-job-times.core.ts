export interface JobRun {
  readonly name: string;
  readonly conclusion: string | null;
  readonly started_at: string | null;
  readonly completed_at: string | null;
  readonly steps: readonly { readonly conclusion: string | null }[];
}

export interface JobTime {
  readonly job: string;
  readonly medianSeconds: number;
  readonly runs: number;
}

interface WorkedRun {
  readonly job: string;
  readonly seconds: number;
  readonly skippedSteps: number;
}

const PULL_REQUEST_BUDGET_SECONDS = 300;
const FIRST_JOB_SECONDS = 20;
export const JOB_BUDGET_SECONDS = PULL_REQUEST_BUDGET_SECONDS - FIRST_JOB_SECONDS;
const RUNNER_SPREAD = 1.2;
export const JOB_LIMIT_SECONDS = JOB_BUDGET_SECONDS * RUNNER_SPREAD;
const MOST_RUNS = 10;
const FEWEST_RUNS = 5;
const SHARD = / \(\d+\/\d+\)$/u;

function isSkipped({ conclusion }: JobRun['steps'][number]): boolean {
  return conclusion === 'skipped';
}

function median(values: readonly number[]): number {
  const sorted = values.toSorted((one, other) => one - other);
  const middle = Math.floor(sorted.length / 2);
  const inTheMiddle = sorted.slice(sorted.length % 2 === 1 ? middle : middle - 1, middle + 1);
  return inTheMiddle.reduce((sum, value) => sum + value, 0) / inTheMiddle.length;
}

interface EndedJob extends JobRun {
  readonly started_at: string;
  readonly completed_at: string;
}

function isEnded(job: JobRun): job is EndedJob {
  return job.conclusion === 'success' && job.started_at !== null && job.completed_at !== null;
}

function measureRun(jobs: readonly JobRun[]): readonly WorkedRun[] {
  const shardsByJob = Map.groupBy(jobs.filter(isEnded), ({ name }) => name.replace(SHARD, ''));
  return [...shardsByJob].map(([job, shards]) => ({
    job,
    seconds:
      Math.max(
        ...shards.map((shard) => Date.parse(shard.completed_at) - Date.parse(shard.started_at)),
      ) / 1000,
    skippedSteps: shards.flatMap(({ steps }) => steps).filter(isSkipped).length,
  }));
}

// @FollowsBlueprint core-decision
export function measureJobTimes(runsNewestFirst: readonly (readonly JobRun[])[]): JobTime[] {
  const runsByJob = Map.groupBy(runsNewestFirst.flatMap(measureRun), ({ job }) => job);
  return [...runsByJob]
    .map(([job, ran]) => {
      const fewestSkipped = Math.min(...ran.map(({ skippedSteps }) => skippedSteps));
      const seconds = ran
        .filter(({ skippedSteps }) => skippedSteps === fewestSkipped)
        .slice(0, MOST_RUNS)
        .map((run) => run.seconds);
      return { job, medianSeconds: median(seconds), runs: seconds.length };
    })
    .filter(({ runs }) => runs >= FEWEST_RUNS);
}

export type JobVerdict = 'within the budget' | 'over the budget' | 'over the limit';

export function judgeJobTime({ medianSeconds }: JobTime): JobVerdict {
  if (medianSeconds > JOB_LIMIT_SECONDS) return 'over the limit';
  return medianSeconds > JOB_BUDGET_SECONDS ? 'over the budget' : 'within the budget';
}
