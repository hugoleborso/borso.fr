import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  EMPTY_SNAPSHOT,
  FRONT_END_APPS,
  FULL_STACK_APPS,
  RANGES,
  SECONDS_PER_WEEK,
  bucketOf,
  buildBugReportIndicators,
  buildCiIndicators,
  buildGatewayIndicators,
  buildMetricQueries,
  buildSecurityIndicators,
  buildSentryIndicators,
  buildSentryIssueIndicators,
  isEverySourceUnavailable,
  judgeAgainstTarget,
  listBuckets,
  listSlowestJobSamples,
  listUnitSuiteSamples,
  listUnavailableSources,
  listWeekStarts,
  metricQueryId,
  oldestBucketStart,
  placeBugReports,
  readAuditCounts,
  readMetricSeries,
  readSnapshot,
  readTargets,
  selectHttpApis,
  type CiJob,
  type CiRun,
  type HttpApi,
  type Indicator,
  type RangeSpec,
  type MetricSeries,
  type SourceResult,
} from './quality-dashboard.core';

const NOW = '2026-10-13';
const WEEK_RANGE: RangeSpec = RANGES.find((range) => range.id === 'week')!;
const WEEK_BUCKETS = listWeekStarts(NOW);
const WEEKS = [
  '2026-08-24',
  '2026-08-31',
  '2026-09-07',
  '2026-09-14',
  '2026-09-21',
  '2026-09-28',
  '2026-10-05',
  '2026-10-12',
];
const EMPTY_WEEKS = WEEKS.map((label) => ({ label, value: null }));
const UNAVAILABLE = { kind: 'unavailable', reason: 'token expired' } as const;
const PRAGMA_PROD: HttpApi = { app: 'pragma', stage: 'prod', apiId: 'ab-1' };
const PRAGMA_PREVIEW: HttpApi = { app: 'pragma', stage: 'preview', apiId: 'cd2' };
const PRAGMA_SECOND_PREVIEW: HttpApi = { app: 'pragma', stage: 'preview', apiId: 'ef3' };

function find(indicators: readonly Indicator[], id: string, app: string): Indicator | undefined {
  return indicators.find((indicator) => indicator.id === id && indicator.app === app);
}

function speedIndicator(id: string, app: string, current: number | null): Indicator {
  return {
    id,
    pillar: 'speed',
    label: id,
    unit: 'ms',
    app,
    current,
    points: [],
    status: { kind: 'ok' },
  };
}

function timed(name: string, startedAt: string, completedAt: string, conclusion = 'success') {
  return { name, conclusion, startedAt, completedAt };
}

const ROOT_SUITE_STEP = timed(
  'Run pnpm exec vitest run --coverage',
  '2026-10-13T14:01:00Z',
  '2026-10-13T14:01:13Z',
);
const BUILD_JOB: CiJob = {
  ...timed('build', '2026-10-13T14:00:02Z', '2026-10-13T14:09:30Z'),
  steps: [ROOT_SUITE_STEP],
};
const CI_RUN: CiRun = {
  id: 45885519561,
  createdAt: '2026-10-13T14:00:00Z',
  event: 'pull_request',
  jobs: [BUILD_JOB],
};

function pragmaJob(seconds: number, conclusion = 'success'): CiJob {
  return {
    ...timed('app-tests (pragma)', '2026-10-13T14:00:10Z', '2026-10-13T14:09:00Z'),
    steps: [
      timed('Run actions/checkout@v7', '2026-10-13T14:00:10Z', '2026-10-13T14:00:20Z'),
      timed(
        'Pure suites and the per-file coverage gate',
        '2026-10-13T14:01:00Z',
        new Date(Date.parse('2026-10-13T14:01:00Z') + seconds * 1000).toISOString(),
        conclusion,
      ),
    ],
  };
}

function pragmaRun(createdAt: string, seconds: number): CiRun {
  return { id: 9, createdAt, event: 'pull_request', jobs: [pragmaJob(seconds)] };
}

describe('the apps the board lists', () => {
  const folders = readdirSync('apps', { withFileTypes: true })
    .filter((entry) => existsSync(join('apps', entry.name, 'package.json')))
    .map((entry) => entry.name);

  it('counts every app that has an API folder as one with an API', () => {
    const withApi = folders.filter((app) => existsSync(join('apps', app, 'api')));
    expect(FULL_STACK_APPS.toSorted()).toEqual(withApi.toSorted());
  });

  it('shows every app of the repository', () => {
    expect([...FULL_STACK_APPS, ...FRONT_END_APPS].toSorted()).toEqual(folders.toSorted());
  });
});

describe('listWeekStarts', () => {
  it('lists the eight Mondays ending with the current week, oldest first', () => {
    expect(listWeekStarts(NOW)).toEqual(WEEKS);
    expect(listWeekStarts('2026-10-12')).toEqual(WEEKS);
    expect(listWeekStarts('2026-10-18')).toEqual(WEEKS);
  });
});

describe('selectHttpApis', () => {
  it('keeps the HTTP APIs named after an application and a stage', () => {
    expect(
      selectHttpApis([
        { Name: 'pragma-prod-api', ApiId: 'a1', ProtocolType: 'HTTP' },
        { Name: 'last-loop-lepin-preview-api', ApiId: 'b2', ProtocolType: 'HTTP' },
        { Name: 'banana-rush-prod-websocket', ApiId: 'c3', ProtocolType: 'WEBSOCKET' },
        { Name: 'banana-rush-prod-api', ApiId: 'd4', ProtocolType: 'WEBSOCKET' },
        { Name: 'something-else', ApiId: 'e5', ProtocolType: 'HTTP' },
        { Name: 'pragma-integ-api', ApiId: 'f6', ProtocolType: 'HTTP' },
        { Name: 'no id' },
        null,
      ]),
    ).toEqual([
      { app: 'pragma', stage: 'prod', apiId: 'a1' },
      { app: 'last-loop-lepin', stage: 'preview', apiId: 'b2' },
    ]);
  });
});

describe('buildMetricQueries', () => {
  it('asks latency and errors for production, and errors only for a preview', () => {
    expect(buildMetricQueries([PRAGMA_PROD, PRAGMA_PREVIEW], SECONDS_PER_WEEK)).toEqual([
      {
        Id: 'latencyP50_ab1',
        MetricStat: {
          Metric: {
            Namespace: 'AWS/ApiGateway',
            MetricName: 'Latency',
            Dimensions: [{ Name: 'ApiId', Value: 'ab-1' }],
          },
          Period: 604_800,
          Stat: 'p50',
        },
      },
      {
        Id: 'latencyP95_ab1',
        MetricStat: {
          Metric: {
            Namespace: 'AWS/ApiGateway',
            MetricName: 'Latency',
            Dimensions: [{ Name: 'ApiId', Value: 'ab-1' }],
          },
          Period: 604_800,
          Stat: 'p95',
        },
      },
      {
        Id: 'serverErrors_ab1',
        MetricStat: {
          Metric: {
            Namespace: 'AWS/ApiGateway',
            MetricName: '5xx',
            Dimensions: [{ Name: 'ApiId', Value: 'ab-1' }],
          },
          Period: 604_800,
          Stat: 'Sum',
        },
      },
      {
        Id: 'throttles_ab1',
        MetricStat: {
          Metric: {
            Namespace: 'AWS/Lambda',
            MetricName: 'Throttles',
            Dimensions: [{ Name: 'FunctionName', Value: 'pragma-prod-api' }],
          },
          Period: 604_800,
          Stat: 'Sum',
        },
      },
      {
        Id: 'serverErrors_cd2',
        MetricStat: {
          Metric: {
            Namespace: 'AWS/ApiGateway',
            MetricName: '5xx',
            Dimensions: [{ Name: 'ApiId', Value: 'cd2' }],
          },
          Period: 604_800,
          Stat: 'Sum',
        },
      },
    ]);
  });

  it('builds an identifier CloudWatch accepts from any API id', () => {
    expect(metricQueryId({ app: 'x', stage: 'prod', apiId: 'A_b-c.9' }, 'latencyP95')).toBe(
      'latencyP95_Abc9',
    );
  });
});

describe('readMetricSeries', () => {
  it('pairs each timestamp with its value, and reads a missing value as zero', () => {
    expect(
      readMetricSeries({
        MetricDataResults: [
          { Id: 'q', Timestamps: ['2026-10-05T00:00:00Z', '2026-10-12T00:00:00Z'], Values: [4] },
        ],
      }),
    ).toEqual([
      {
        id: 'q',
        points: [
          { timestamp: '2026-10-05T00:00:00Z', value: 4 },
          { timestamp: '2026-10-12T00:00:00Z', value: 0 },
        ],
      },
    ]);
  });

  it('refuses a response of another shape', () => {
    expect(() => readMetricSeries({ Results: [] })).toThrow();
  });
});

function series(id: string, points: readonly (readonly [string, number])[]): MetricSeries {
  return { id, points: points.map(([timestamp, value]) => ({ timestamp, value })) };
}

describe('buildGatewayIndicators', () => {
  const reading = {
    kind: 'ok',
    value: {
      apis: [PRAGMA_PROD, PRAGMA_PREVIEW, PRAGMA_SECOND_PREVIEW],
      current: [
        series('latencyP50_ab1', [['2026-10-06T09:00:00Z', 89.6]]),
        series('latencyP95_ab1', [['2026-10-06T09:00:00Z', 1391.2]]),
        series('serverErrors_ab1', [['2026-10-06T09:00:00Z', 20]]),
        series('serverErrors_cd2', [['2026-10-06T09:00:00Z', 2]]),
        series('serverErrors_ef3', [['2026-10-06T09:00:00Z', 3]]),
        series('throttles_ab1', [['2026-10-06T09:00:00Z', 545]]),
      ],
      buckets: [
        series('latencyP50_ab1', [
          ['2026-10-05T00:00:00Z', 80.4],
          ['2026-10-12T00:00:00Z', 120],
        ]),
        series('latencyP95_ab1', []),
        series('serverErrors_ab1', [['2026-10-12T00:00:00Z', 7]]),
        series('serverErrors_cd2', [['2026-09-28T00:00:00Z', 1]]),
        series('serverErrors_ef3', [['2026-09-28T00:00:00Z', 5]]),
      ],
    },
  } as const;
  const buildDefault = (): readonly Indicator[] =>
    buildGatewayIndicators(reading, ['pragma', 'talos', 'borso-fr'], WEEK_RANGE, WEEK_BUCKETS);

  it('reports five indicators per application, in pillar order', () => {
    const indicators = buildDefault();
    expect(indicators.map((indicator) => `${indicator.app}:${indicator.id}`)).toEqual([
      'pragma:errors-preview',
      'pragma:errors-prod',
      'pragma:throttles-prod',
      'pragma:latency-p50',
      'pragma:latency-p95',
      'talos:errors-preview',
      'talos:errors-prod',
      'talos:throttles-prod',
      'talos:latency-p50',
      'talos:latency-p95',
      'borso-fr:errors-preview',
      'borso-fr:errors-prod',
      'borso-fr:throttles-prod',
      'borso-fr:latency-p50',
      'borso-fr:latency-p95',
    ]);
  });

  it('sums the errors of every preview, and of production on its own', () => {
    const indicators = buildDefault();
    const previews = find(indicators, 'errors-preview', 'pragma');
    expect(previews).toMatchObject({
      pillar: 'stability',
      label: '5xx, previews',
      unit: 'count',
      current: 5,
      status: { kind: 'ok' },
    });
    expect(previews?.points.at(5)).toEqual({ label: '2026-09-28', value: 6 });
    expect(previews?.points.at(0)).toEqual({ label: '2026-08-24', value: 0 });
    const production = find(indicators, 'errors-prod', 'pragma');
    expect(production).toMatchObject({
      pillar: 'stability',
      label: '5xx, production',
      unit: 'count',
      current: 20,
    });
    expect(production?.points.at(7)).toEqual({ label: '2026-10-12', value: 7 });
  });

  it('sums the throttled calls of production', () => {
    const indicators = buildDefault();
    expect(find(indicators, 'throttles-prod', 'pragma')).toMatchObject({
      pillar: 'stability',
      label: 'Throttled requests, production',
      unit: 'count',
      current: 545,
    });
  });

  it('rounds latency to the millisecond and leaves a week with no data empty', () => {
    const indicators = buildDefault();
    const median = find(indicators, 'latency-p50', 'pragma');
    expect(median).toMatchObject({
      pillar: 'speed',
      label: 'p50',
      unit: 'ms',
      current: 90,
    });
    expect(median?.points.slice(6)).toEqual([
      { label: '2026-10-05', value: 80 },
      { label: '2026-10-12', value: 120 },
    ]);
    expect(median?.points.at(0)?.value).toBeNull();
    const tail = find(indicators, 'latency-p95', 'pragma');
    expect(tail).toMatchObject({
      pillar: 'speed',
      label: 'p95',
      unit: 'ms',
      current: 1391,
    });
    expect(tail?.points).toEqual(EMPTY_WEEKS);
  });

  it('keeps the slowest API when an application has two in production', () => {
    const twoApis = buildGatewayIndicators(
      {
        kind: 'ok',
        value: {
          apis: [PRAGMA_PROD, { app: 'pragma', stage: 'prod', apiId: 'zz' }],
          current: [
            series('latencyP50_ab1', [['2026-10-06T00:00:00Z', 40]]),
            series('latencyP50_zz', [['2026-10-06T00:00:00Z', 70]]),
          ],
          buckets: [],
        },
      },
      ['pragma'],
      WEEK_RANGE,
      WEEK_BUCKETS,
    );
    expect(find(twoApis, 'latency-p50', 'pragma')?.current).toBe(70);
    expect(find(twoApis, 'errors-prod', 'pragma')?.current).toBe(0);
    expect(find(twoApis, 'latency-p95', 'pragma')?.current).toBeNull();
  });

  it('says no preview is deployed, and no API exists, rather than zero', () => {
    const indicators = buildDefault();
    expect(find(indicators, 'errors-preview', 'talos')).toEqual({
      id: 'errors-preview',
      pillar: 'stability',
      label: '5xx, previews',
      unit: 'count',
      app: 'talos',
      current: null,
      points: EMPTY_WEEKS,
      status: { kind: 'not-applicable', reason: 'no preview deployed' },
    });
    expect(find(indicators, 'latency-p50', 'talos')?.status).toEqual({
      kind: 'not-applicable',
      reason: 'no production API deployed',
    });
    expect(find(indicators, 'errors-prod', 'borso-fr')?.status).toEqual({
      kind: 'not-applicable',
      reason: 'no API',
    });
  });

  it('passes an unavailable source through to every full-stack cell', () => {
    const failed = buildGatewayIndicators(
      UNAVAILABLE,
      ['pragma', 'borso-fr'],
      WEEK_RANGE,
      WEEK_BUCKETS,
    );
    expect(find(failed, 'latency-p95', 'pragma')).toMatchObject({
      current: null,
      points: EMPTY_WEEKS,
      status: UNAVAILABLE,
    });
    expect(find(failed, 'latency-p95', 'borso-fr')?.status.kind).toBe('not-applicable');
  });
});

describe('ranges', () => {
  const hourRange = RANGES.find((range) => range.id === 'hour');
  const minuteRange = RANGES.find((range) => range.id === 'minute');

  it('names the three ranges the board offers', () => {
    expect(RANGES.map((range) => [range.id, range.title, range.buckets])).toEqual([
      ['week', 'week by week', 8],
      ['hour', 'last 12 hours', 12],
      ['minute', 'last 60 minutes', 60],
    ]);
  });

  it('lists a bucket per week, per hour and per minute, oldest first', () => {
    const clock = new Date('2026-10-13T14:37:42Z');
    expect(listBuckets(WEEK_RANGE, clock)).toEqual(WEEKS);
    const hours = listBuckets(hourRange!, clock);
    expect(hours.length).toBe(12);
    expect(hours.at(0)).toBe('03:00');
    expect(hours.at(-1)).toBe('14:00');
    const minutes = listBuckets(minuteRange!, clock);
    expect(minutes.length).toBe(60);
    expect(minutes.at(0)).toBe('13:38');
    expect(minutes.at(-1)).toBe('14:37');
  });

  it('places a timestamp in the bucket that holds it', () => {
    expect(bucketOf(WEEK_RANGE, '2026-10-14T09:12:00Z')).toBe('2026-10-12');
    expect(bucketOf(hourRange!, '2026-10-13T14:59:59Z')).toBe('14:00');
    expect(bucketOf(minuteRange!, '2026-10-13T14:37:59Z')).toBe('14:37');
  });

  it('asks CloudWatch for the period the range buckets by', () => {
    expect(buildMetricQueries([PRAGMA_PROD], 60).at(0)?.MetricStat.Period).toBe(60);
  });
});

describe('CI timing', () => {
  const clock = new Date('2026-10-13T14:37:42Z');
  const hourRange = RANGES.find((range) => range.id === 'hour')!;
  const skippedJob: CiJob = {
    ...timed('kaizen-balance', '2026-10-13T14:00:01Z', '2026-10-13T14:00:00Z', 'skipped'),
    steps: [],
  };
  const runs: readonly CiRun[] = [
    { ...CI_RUN, jobs: [BUILD_JOB, pragmaJob(249), skippedJob] },
    {
      id: 2,
      createdAt: '2026-10-06T09:00:00Z',
      event: 'pull_request',
      jobs: [pragmaJob(40.4), { ...pragmaJob(12), name: 'app-tests (pragma-e2e)' }],
    },
    { id: 3, createdAt: '2026-10-07T09:00:00Z', event: 'push', jobs: [pragmaJob(900)] },
    { id: 4, createdAt: '2026-10-08T09:00:00Z', event: 'pull_request', jobs: [skippedJob] },
    {
      id: 5,
      createdAt: '2026-10-09T09:00:00Z',
      event: 'pull_request',
      jobs: [pragmaJob(77, 'skipped')],
    },
  ];

  it('times the unit suite step of an application, on pull requests only, to the second', () => {
    expect(listUnitSuiteSamples(runs, 'pragma')).toEqual([
      { at: '2026-10-13T14:00:00Z', seconds: 249 },
      { at: '2026-10-06T09:00:00Z', seconds: 40 },
    ]);
    expect(listUnitSuiteSamples(runs, 'talos')).toEqual([]);
  });

  it('adds up the unit suite of an application that CI splits over steps and shards', () => {
    const ungatedStep = timed(
      'Pure suites that hold no gated file',
      '2026-10-13T14:03:00Z',
      '2026-10-13T14:03:30Z',
    );
    const gated = pragmaJob(60);
    const split: CiRun = {
      ...CI_RUN,
      jobs: [
        { ...gated, steps: [...gated.steps, ungatedStep] },
        { ...gated, name: 'app-tests (pragma-ungated) (1/2)', steps: [ungatedStep] },
        { ...gated, name: 'app-tests (pragma-ungated) (12/12)', steps: [ungatedStep] },
      ],
    };
    expect(listUnitSuiteSamples([split], 'pragma')).toEqual([
      { at: '2026-10-13T14:00:00Z', seconds: 150 },
    ]);
  });

  it('times the root suite of the build job for the repository row', () => {
    expect(listUnitSuiteSamples(runs, 'repository')).toEqual([
      { at: '2026-10-13T14:00:00Z', seconds: 13 },
    ]);
  });

  it('keeps the slowest job of each run and ignores skipped jobs', () => {
    expect(listSlowestJobSamples(runs)).toEqual([
      { at: '2026-10-13T14:00:00Z', seconds: 568 },
      { at: '2026-10-06T09:00:00Z', seconds: 530 },
      { at: '2026-10-09T09:00:00Z', seconds: 530 },
    ]);
  });

  it('builds one unit suite row per application plus the repository, and one CI row', () => {
    const indicators = buildCiIndicators(
      { kind: 'ok', value: runs },
      ['pragma', 'talos'],
      WEEK_RANGE,
      WEEK_BUCKETS,
      clock,
    );
    expect(indicators.map((indicator) => `${indicator.app}:${indicator.id}`)).toEqual([
      'pragma:test-time',
      'talos:test-time',
      'repository:test-time',
      'repository:ci-time',
    ]);
    expect(find(indicators, 'test-time', 'pragma')).toEqual({
      id: 'test-time',
      label: 'Unit suite time',
      pillar: 'speed',
      unit: 's',
      app: 'pragma',
      current: 249,
      points: WEEKS.map((label) => ({
        label,
        value: { '2026-10-05': 40, '2026-10-12': 249 }[label] ?? null,
      })),
      status: { kind: 'ok' },
    });
    expect(find(indicators, 'test-time', 'talos')?.current).toBeNull();
    expect(find(indicators, 'test-time', 'talos')?.points).toEqual(EMPTY_WEEKS);
    expect(find(indicators, 'ci-time', 'repository')).toMatchObject({
      label: 'CI time, slowest job',
      pillar: 'speed',
      unit: 's',
      current: 568,
    });
  });

  it('measures the rolling window from now, and leaves a bucket with no run empty', () => {
    const indicators = buildCiIndicators(
      { kind: 'ok', value: runs },
      ['pragma'],
      hourRange,
      listBuckets(hourRange, clock),
      clock,
    );
    const pragma = find(indicators, 'test-time', 'pragma');
    expect(pragma?.current).toBe(249);
    expect(pragma?.points.at(-1)).toEqual({ label: '14:00', value: 249 });
    expect(pragma?.points.at(-2)).toEqual({ label: '13:00', value: null });
    const later = new Date('2026-10-14T02:00:01Z');
    expect(
      find(
        buildCiIndicators({ kind: 'ok', value: runs }, ['pragma'], hourRange, [], later),
        'test-time',
        'pragma',
      )?.current,
    ).toBeNull();
    const edge = new Date(Date.parse(CI_RUN.createdAt) + hourRange.windowSeconds * 1000);
    expect(
      find(
        buildCiIndicators({ kind: 'ok', value: runs }, ['pragma'], hourRange, [], edge),
        'test-time',
        'pragma',
      )?.current,
    ).toBe(249);
  });

  it('starts the history at the oldest bucket the range draws', () => {
    expect(new Date(oldestBucketStart(WEEK_RANGE, clock)).toISOString()).toBe(
      '2026-08-24T00:00:00.000Z',
    );
    expect(new Date(oldestBucketStart(hourRange, clock)).toISOString()).toBe(
      '2026-10-13T03:00:00.000Z',
    );
    const friday = new Date('2026-10-16T10:00:00Z');
    expect(new Date(oldestBucketStart(WEEK_RANGE, friday)).toISOString()).toBe(
      '2026-08-24T00:00:00.000Z',
    );
  });

  it('keeps a run from another day out of the hour it shares a clock label with', () => {
    const points = find(
      buildCiIndicators(
        {
          kind: 'ok',
          value: [
            pragmaRun('2026-10-12T14:10:00Z', 500),
            pragmaRun('2026-10-13T03:00:00Z', 31),
            pragmaRun('2026-10-13T02:59:59Z', 700),
          ],
        },
        ['pragma'],
        hourRange,
        listBuckets(hourRange, clock),
        clock,
      ),
      'test-time',
      'pragma',
    )?.points;
    expect(points?.at(0)).toEqual({ label: '03:00', value: 31 });
    expect(points?.at(-1)).toEqual({ label: '14:00', value: null });
  });

  it('draws a run from the oldest Monday, whatever weekday the board is refreshed on', () => {
    const friday = new Date('2026-10-16T10:00:00Z');
    const points = find(
      buildCiIndicators(
        {
          kind: 'ok',
          value: [{ ...CI_RUN, createdAt: '2026-08-24T08:00:00Z', jobs: [pragmaJob(45)] }],
        },
        ['pragma'],
        WEEK_RANGE,
        listBuckets(WEEK_RANGE, friday),
        friday,
      ),
      'test-time',
      'pragma',
    )?.points;
    expect(points?.at(0)).toEqual({ label: '2026-08-24', value: 45 });
  });

  it('passes an unavailable source through to every cell', () => {
    const indicators = buildCiIndicators(UNAVAILABLE, ['pragma'], WEEK_RANGE, WEEK_BUCKETS, clock);
    expect(indicators).toHaveLength(3);
    for (const indicator of indicators) {
      expect(indicator.status).toEqual(UNAVAILABLE);
      expect(indicator.current).toBeNull();
      expect(indicator.points).toEqual(EMPTY_WEEKS);
    }
  });
});

describe('Sentry', () => {
  const reading = {
    kind: 'ok',
    value: {
      rolling: [
        { app: 'pragma', environment: 'prod', count: 3 },
        { app: 'pragma', environment: 'prod', count: 2 },
        { app: 'pragma', environment: 'preview', count: 4 },
        { app: 'last-loop-lepin', environment: 'prod', count: 9 },
      ],
      history: new Map([['2026-10-05', [{ app: 'pragma', environment: 'prod', count: 6 }]]]),
    },
  } as const;

  it('counts each application per environment, week by week', () => {
    const indicators = buildSentryIndicators(reading, ['pragma', 'other-app'], WEEK_BUCKETS);
    expect(find(indicators, 'sentry-errors-prod', 'pragma')).toMatchObject({
      pillar: 'stability',
      label: 'Sentry errors, production',
      unit: 'count',
      current: 5,
      status: { kind: 'ok' },
    });
    expect(find(indicators, 'sentry-errors-prod', 'pragma')?.points.slice(6)).toEqual([
      { label: '2026-10-05', value: 6 },
      { label: '2026-10-12', value: null },
    ]);
    expect(find(indicators, 'sentry-errors-preview', 'pragma')).toMatchObject({
      label: 'Sentry errors, previews',
      current: 4,
    });
  });

  it('passes an unavailable source through', () => {
    const indicators = buildSentryIndicators(UNAVAILABLE, ['pragma'], WEEK_BUCKETS);
    expect(indicators.map((indicator) => indicator.status)).toEqual([UNAVAILABLE, UNAVAILABLE]);
    expect(indicators.every((indicator) => indicator.current === null)).toBe(true);
    expect(indicators.map((indicator) => indicator.points)).toEqual([EMPTY_WEEKS, EMPTY_WEEKS]);
  });
});

const REPORTS = [
  { id: 'id-1', status: 'idea', createdAt: '2026-10-06T10:00:00Z', title: 'The setlist freezes' },
  { id: 'id-2', status: 'shipped', createdAt: '2026-09-30T08:00:00Z', title: 'Login loops' },
  { id: 'id-3', status: 'planned', createdAt: '2026-10-12T08:00:00Z', title: 'A' },
];

describe('Sentry issues', () => {
  it('counts the open issues of each application', () => {
    const indicators = buildSentryIssueIndicators(
      {
        kind: 'ok',
        value: [
          { app: 'pragma', count: 5 },
          { app: 'pragma', count: 1 },
          { app: 'talos', count: 0 },
        ],
      },
      ['pragma', 'talos'],
    );
    expect(find(indicators, 'sentry-issues-open', 'pragma')).toEqual({
      id: 'sentry-issues-open',
      pillar: 'stability',
      label: 'Sentry issues open',
      unit: 'count',
      app: 'pragma',
      points: [],
      current: 6,
      status: { kind: 'ok' },
    });
    expect(find(indicators, 'sentry-issues-open', 'talos')).toMatchObject({
      current: 0,
      status: { kind: 'ok' },
    });
  });

  it('refuses to read a missing row as zero, because the call that fills it can fail', () => {
    const indicators = buildSentryIssueIndicators(
      { kind: 'ok', value: [{ app: 'pragma', count: 5 }] },
      ['pragma', 'talos'],
    );
    expect(find(indicators, 'sentry-issues-open', 'talos')).toMatchObject({
      current: null,
      status: { kind: 'unavailable', reason: 'no issue count collected for this app' },
    });
  });

  it('passes an unavailable source through', () => {
    expect(buildSentryIssueIndicators(UNAVAILABLE, ['pragma']).at(0)).toMatchObject({
      current: null,
      status: UNAVAILABLE,
    });
  });
});

describe('bug reports', () => {
  it('counts the open reports, and the reports filed each week', () => {
    const indicators = buildBugReportIndicators(
      { kind: 'ok', value: REPORTS },
      ['pragma', 'talos'],
      WEEK_RANGE,
      WEEK_BUCKETS,
    );
    const pragma = find(indicators, 'user-bug-reports-open', 'pragma');
    expect(pragma).toMatchObject({
      pillar: 'stability',
      label: 'User bugs open',
      unit: 'count',
      current: 2,
      status: { kind: 'ok' },
    });
    expect(pragma?.points.slice(5)).toEqual([
      { label: '2026-09-28', value: 1 },
      { label: '2026-10-05', value: 1 },
      { label: '2026-10-12', value: 1 },
    ]);
    expect(find(indicators, 'user-bug-reports-open', 'talos')).toMatchObject({
      current: null,
      points: EMPTY_WEEKS,
      status: { kind: 'not-applicable', reason: 'pragma only' },
    });
  });

  it('treats a declined report as closed, and passes an unavailable source through', () => {
    const declined = buildBugReportIndicators(
      { kind: 'ok', value: [{ id: 'x', status: 'declined', createdAt: '2026-10-06', title: 't' }] },
      ['pragma'],
      WEEK_RANGE,
      WEEK_BUCKETS,
    );
    expect(declined.at(0)?.current).toBe(0);
    expect(
      buildBugReportIndicators(UNAVAILABLE, ['pragma'], WEEK_RANGE, WEEK_BUCKETS).at(0),
    ).toMatchObject({
      current: null,
      status: UNAVAILABLE,
    });
  });

  it('leaves the history empty outside the week range', () => {
    const hourRange = RANGES.find((range) => range.id === 'hour');
    const hourly = buildBugReportIndicators(
      { kind: 'ok', value: REPORTS },
      ['pragma'],
      hourRange!,
      ['14:00', '15:00'],
    );
    expect(hourly.at(0)?.current).toBe(2);
    expect(hourly.at(0)?.points).toEqual([
      { label: '14:00', value: null },
      { label: '15:00', value: null },
    ]);
  });

  it('places each report as a stage E dot on pragma', () => {
    expect(placeBugReports(REPORTS.slice(0, 1))).toEqual([
      {
        slug: 'improvement-id-1',
        title: 'Bug report: The setlist freezes',
        date: '2026-10-06',
        zone: 'apps/pragma',
        weakPoint: null,
        recurs: [],
        stage: 'E',
        link: 'https://pragma-music.fr/improvements',
      },
    ]);
  });
});

describe('readSnapshot', () => {
  const improvement = {
    id: 'id-1',
    title: 'Deezer link broken',
    status: 'idea',
    kind: 'bug',
    createdAt: '2026-10-06T10:00:00Z',
  };

  it('reads every source a session collected, and keeps only the bug reports', () => {
    const snapshot = readSnapshot({
      sentry: {
        rolling: [{ app: 'pragma', environment: 'prod', count: 3 }],
        weekly: { '2026-10-05': [{ app: 'pragma', environment: 'prod', count: 2 }] },
        hour: [{ app: 'pragma', environment: 'prod', count: 1 }],
        minute: [],
      },
      sentryIssues: [{ app: 'pragma', count: 5 }],
      improvements: [improvement, { ...improvement, id: 'id-2', kind: 'idea' }],
      dependabot: { criticalOrHigh: 1, other: 0 },
      secretScanning: 0,
      ci: { runs: [CI_RUN] },
    });
    expect(snapshot.ci).toEqual({ kind: 'ok', value: [CI_RUN] });
    expect(snapshot.sentry).toEqual({
      kind: 'ok',
      value: {
        week: {
          rolling: [{ app: 'pragma', environment: 'prod', count: 3 }],
          history: new Map([['2026-10-05', [{ app: 'pragma', environment: 'prod', count: 2 }]]]),
        },
        hour: { rolling: [{ app: 'pragma', environment: 'prod', count: 1 }], history: new Map() },
        minute: { rolling: [], history: new Map() },
      },
    });
    expect(snapshot.bugReports).toEqual({
      kind: 'ok',
      value: [
        {
          id: 'id-1',
          title: 'Deezer link broken',
          status: 'idea',
          createdAt: '2026-10-06T10:00:00Z',
        },
      ],
    });
    expect(snapshot.sentryIssues).toEqual({ kind: 'ok', value: [{ app: 'pragma', count: 5 }] });
    expect(snapshot.dependabot).toEqual({ kind: 'ok', value: { criticalOrHigh: 1, other: 0 } });
    expect(snapshot.secretScanning).toEqual({ kind: 'ok', value: 0 });
  });

  it('reads a source the session could not collect as unavailable, with its reason', () => {
    const unavailable = { unavailable: 'disabled on the repository' };
    expect(
      readSnapshot({
        sentry: unavailable,
        sentryIssues: unavailable,
        improvements: unavailable,
        dependabot: unavailable,
        secretScanning: unavailable,
        ci: unavailable,
      }),
    ).toEqual({
      sentry: { kind: 'unavailable', reason: 'disabled on the repository' },
      sentryIssues: { kind: 'unavailable', reason: 'disabled on the repository' },
      bugReports: { kind: 'unavailable', reason: 'disabled on the repository' },
      dependabot: { kind: 'unavailable', reason: 'disabled on the repository' },
      secretScanning: { kind: 'unavailable', reason: 'disabled on the repository' },
      ci: { kind: 'unavailable', reason: 'disabled on the repository' },
    });
  });

  it('refuses a snapshot a session got wrong rather than drawing it', () => {
    const valid = {
      sentry: { unavailable: 'x' },
      sentryIssues: { unavailable: 'x' },
      improvements: [improvement],
      dependabot: { unavailable: 'x' },
      secretScanning: 0,
      ci: { runs: [CI_RUN] },
    };
    expect(() => readSnapshot({ ...valid, secretScanning: -1 })).toThrow(
      /^the snapshot is malformed at secretScanning \(.+\)$/,
    );
    expect(() => readSnapshot(3)).toThrow(/^the snapshot is malformed at the file \(.+\)$/);
    expect(() => readSnapshot({ ...valid, secretScanning: -1, ci: 3 })).toThrow(
      /secretScanning \(.+\), ci \(.+\)$/,
    );
    expect(() => readSnapshot({ ...valid, sentry: { unavailable: '' } })).toThrow();
    expect(() =>
      readSnapshot({
        ...valid,
        sentry: { unavailable: 'x', rolling: [], weekly: {}, hour: [], minute: [] },
      }),
    ).not.toThrow();
    expect(() =>
      readSnapshot({ ...valid, improvements: [{ ...improvement, createdAt: 'x2026-10-06' }] }),
    ).toThrow();
    expect(() =>
      readSnapshot({ ...valid, improvements: [{ ...improvement, createdAt: '2026-10-6' }] }),
    ).toThrow();
    expect(() => readSnapshot({ ...valid, improvements: [{ ...improvement, id: '' }] })).toThrow();
    expect(() =>
      readSnapshot({ ...valid, dependabot: { criticalOrHigh: 1.5, other: 0 } }),
    ).toThrow();
    const { ci: _ci, ...withoutCi } = valid;
    expect(() => readSnapshot(withoutCi)).toThrow();
    expect(() => readSnapshot({ ...valid, ci: [CI_RUN] })).toThrow();
    expect(() => readSnapshot({ ...valid, ci: { runs: [{ ...CI_RUN, id: 0 }] } })).toThrow();
    expect(() => readSnapshot({ ...valid, ci: { runs: [{ ...CI_RUN, event: '' }] } })).toThrow();
    expect(() =>
      readSnapshot({ ...valid, ci: { runs: [{ ...CI_RUN, createdAt: '2026-10-12' }] } }),
    ).toThrow();
    const brokenJob = { ...BUILD_JOB, completedAt: 'later' };
    expect(() =>
      readSnapshot({ ...valid, ci: { runs: [{ ...CI_RUN, jobs: [brokenJob] }] } }),
    ).toThrow();
    const unnamedStep = { ...BUILD_JOB, steps: [{ ...ROOT_SUITE_STEP, name: '' }] };
    expect(() =>
      readSnapshot({ ...valid, ci: { runs: [{ ...CI_RUN, jobs: [unnamedStep] }] } }),
    ).toThrow();
    const nullConclusion = { ...BUILD_JOB, conclusion: null };
    expect(() =>
      readSnapshot({ ...valid, ci: { runs: [{ ...CI_RUN, jobs: [nullConclusion] }] } }),
    ).not.toThrow();
    const emptyConclusion = { ...BUILD_JOB, conclusion: '' };
    expect(() =>
      readSnapshot({ ...valid, ci: { runs: [{ ...CI_RUN, jobs: [emptyConclusion] }] } }),
    ).toThrow();
  });

  it('starts empty, with every session source not collected', () => {
    const notCollected = { kind: 'unavailable', reason: 'not collected' };
    expect(EMPTY_SNAPSHOT).toEqual({
      sentry: notCollected,
      sentryIssues: notCollected,
      bugReports: notCollected,
      dependabot: notCollected,
      secretScanning: notCollected,
      ci: notCollected,
    });
  });
});

describe('security', () => {
  it('splits the audit the same way', () => {
    expect(
      readAuditCounts({
        metadata: { vulnerabilities: { info: 1, low: 2, moderate: 3, high: 4, critical: 5 } },
      }),
    ).toEqual({ criticalOrHigh: 9, other: 6 });
    expect(() => readAuditCounts({ advisories: {} })).toThrow();
  });

  it('reports five repository rows with no trend', () => {
    const indicators = buildSecurityIndicators({
      dependabot: { kind: 'ok', value: { criticalOrHigh: 1, other: 2 } },
      audit: UNAVAILABLE,
      secretScanning: { kind: 'ok', value: 0 },
    });
    expect(
      indicators.map((indicator) => [indicator.id, indicator.label, indicator.current]),
    ).toEqual([
      ['dependabot-critical-high', 'Dependabot, critical or high', 1],
      ['dependabot-other', 'Dependabot, moderate or low', 2],
      ['audit-critical-high', 'pnpm audit, critical or high', null],
      ['audit-other', 'pnpm audit, moderate or low', null],
      ['secret-scanning-open', 'Secret scanning, open', 0],
    ]);
    expect(indicators.at(0)).toMatchObject({
      pillar: 'security',
      unit: 'count',
      app: 'repository',
      points: [],
      status: { kind: 'ok' },
    });
    expect(indicators.at(2)?.status).toEqual(UNAVAILABLE);
  });
});

describe('security with every source read', () => {
  it('reads both halves of the audit', () => {
    const indicators = buildSecurityIndicators({
      dependabot: UNAVAILABLE,
      audit: { kind: 'ok', value: { criticalOrHigh: 42, other: 46 } },
      secretScanning: UNAVAILABLE,
    });
    expect(indicators.map((indicator) => indicator.current)).toEqual([null, null, 42, 46, null]);
  });
});

const readTwoTargets = (): ReturnType<typeof readTargets> =>
  readTargets(
    '| Indicator | App | Ceiling |\n| --- | --- | --- |\n| `latency-p95` | pragma | 1500 |\n| `errors-prod` | talos | 0 |\n| latency-p50 | pragma | 10 |\n',
  );

describe('targets', () => {
  it('reads one target per row that names an indicator in backticks', () => {
    expect(readTwoTargets()).toEqual([
      { indicatorId: 'latency-p95', app: 'pragma', ceiling: 1500 },
      { indicatorId: 'errors-prod', app: 'talos', ceiling: 0 },
    ]);
  });

  it('judges a value at its ceiling as within, above it as over, and no target as none', () => {
    const targets = readTwoTargets();
    expect(judgeAgainstTarget(speedIndicator('latency-p95', 'pragma', 1500), targets)).toBe(
      'within',
    );
    expect(judgeAgainstTarget(speedIndicator('latency-p95', 'pragma', 1501), targets)).toBe('over');
    expect(judgeAgainstTarget(speedIndicator('latency-p95', 'talos', 9000), targets)).toBe('none');
    expect(judgeAgainstTarget(speedIndicator('errors-prod', 'pragma', 9), targets)).toBe('none');
    expect(judgeAgainstTarget(speedIndicator('errors-prod', 'talos', null), targets)).toBe('none');
  });

  it('holds an application created after a row for every app, unless a row names it', () => {
    const targets = readTargets(
      ['| `sentry-issues-open` | every app | 0 |', '| `sentry-issues-open` | talos | 3 |'].join(
        '\n',
      ),
    );
    const judgeOpen = (app: string, count: number): string =>
      judgeAgainstTarget(speedIndicator('sentry-issues-open', app, count), targets);
    expect(judgeOpen('skull-king', 1)).toBe('over');
    expect(judgeOpen('talos', 3)).toBe('within');
  });
});

describe('source outcomes', () => {
  const ok: SourceResult<number> = { kind: 'ok', value: 1 };

  it('names each unavailable source with its reason', () => {
    expect(
      listUnavailableSources(
        new Map<string, SourceResult<unknown>>([
          ['CloudWatch', ok],
          ['Sentry', UNAVAILABLE],
        ]),
      ),
    ).toEqual(['Sentry: token expired']);
  });

  it('fails the run only when every source failed', () => {
    expect(isEverySourceUnavailable(new Map([['a', UNAVAILABLE]]))).toBe(true);
    expect(
      isEverySourceUnavailable(
        new Map<string, SourceResult<unknown>>([
          ['a', UNAVAILABLE],
          ['b', ok],
        ]),
      ),
    ).toBe(false);
    expect(isEverySourceUnavailable(new Map())).toBe(false);
  });
});
