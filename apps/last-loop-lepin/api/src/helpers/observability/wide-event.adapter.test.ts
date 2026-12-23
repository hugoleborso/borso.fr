/**
 * @vitest-environment node
 */

import { DrizzleQueryError } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const spanRecorder = vi.hoisted(() => ({ recordAttributesOnActiveSpan: vi.fn() }));

vi.mock('./error-reporting.adapter', () => spanRecorder);

type WideEventAdapter = typeof import('./wide-event.adapter');

async function importFreshAdapter(): Promise<WideEventAdapter> {
  vi.resetModules();
  return await import('./wide-event.adapter');
}

function captureWrittenLines() {
  return vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
}

function readWrittenEvents(write: ReturnType<typeof captureWrittenLines>): unknown[] {
  return write.mock.calls.map(([line]) => {
    const parsedLine: unknown = JSON.parse(String(line));
    return parsedLine;
  });
}

beforeEach(() => {
  vi.stubEnv('STAGE', 'preview');
  vi.stubEnv('SENTRY_RELEASE', '4f2c9d1');
});

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

// @FollowsBlueprint test-node-adapter
describe('runInWideEvent', () => {
  it('writes one line holding the opening fields, the added ones and the outcome, then sets them on the span', async () => {
    const write = captureWrittenLines();
    const { addWideEventFields, runInWideEvent } = await importFreshAdapter();

    const answer = await runInWideEvent({ 'event.kind': 'scheduled' }, async () => {
      addWideEventFields({ 'job.failed_steps': ['first'] });
      await Promise.resolve();
      addWideEventFields({ 'job.failed_steps': ['second'] });
      return 'done';
    });

    const expectedEvent = {
      'service.name': 'last-loop-lepin-api',
      'service.stage': 'preview',
      'service.version': '4f2c9d1',
      'lambda.cold_start': true,
      'event.kind': 'scheduled',
      'job.failed_steps': ['first', 'second'],
      outcome: 'success',
    };
    expect(answer).toBe('done');
    expect(readWrittenEvents(write)).toStrictEqual([expectedEvent]);
    expect(spanRecorder.recordAttributesOnActiveSpan).toHaveBeenCalledExactlyOnceWith(
      expectedEvent,
    );
  });

  it('leaves the stage out when the environment sets an empty one', async () => {
    vi.stubEnv('STAGE', '');
    const write = captureWrittenLines();
    const { runInWideEvent } = await importFreshAdapter();

    await runInWideEvent({}, () => Promise.resolve());

    expect(readWrittenEvents(write)[0]).not.toHaveProperty('service.stage');
  });

  it('marks only the first event of an instance as a cold start', async () => {
    const write = captureWrittenLines();
    const { runInWideEvent } = await importFreshAdapter();

    await runInWideEvent({}, () => Promise.resolve());
    await runInWideEvent({}, () => Promise.resolve());

    expect(readWrittenEvents(write)).toMatchObject([
      { 'lambda.cold_start': true },
      { 'lambda.cold_start': false },
    ]);
  });

  it('records the failure of work that threw and throws it on', async () => {
    const write = captureWrittenLines();
    const { runInWideEvent } = await importFreshAdapter();
    const failure = new RangeError('no row');

    await expect(
      runInWideEvent({ 'event.kind': 'scheduled' }, () => Promise.reject(failure)),
    ).rejects.toBe(failure);

    expect(readWrittenEvents(write)).toMatchObject([
      {
        outcome: 'failed',
        'error.type': 'RangeError',
        'error.stack': expect.stringContaining('wide-event.adapter.test.ts'),
      },
    ]);
    expect(String(write.mock.calls[0]?.[0])).not.toContain('no row');
  });

  it('records a failed query by the code of its driver and no parameter, whatever threw it', async () => {
    const write = captureWrittenLines();
    const { runInWideEvent } = await importFreshAdapter();
    const refusal = Object.assign(new Error('refused "secret"'), {
      name: 'PostgresError',
      code: '23505',
      detail: 'Key (email)=(secret) already exists.',
      table_name: 'rows',
    });
    const failures = [new DrizzleQueryError('select $1', ['secret'], refusal), refusal];

    for (const failure of failures) {
      await expect(runInWideEvent({}, () => Promise.reject(failure))).rejects.toBe(failure);
    }

    expect(readWrittenEvents(write)).toMatchObject([
      {
        outcome: 'failed',
        'error.code': '23505',
        'error.failed_query': 'PostgresError code=23505 table_name=rows, in: select $1',
      },
      {
        outcome: 'failed',
        'error.type': 'PostgresError',
        'error.code': '23505',
        'error.failed_query': 'PostgresError code=23505 table_name=rows',
      },
    ]);
    expect(write.mock.calls.join('')).not.toContain('secret');
  });

  it('records a thrown value that is not an error, never its text', async () => {
    const write = captureWrittenLines();
    const { runInWideEvent } = await importFreshAdapter();

    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- this case is exactly the non-Error value describeThrownValue names NonErrorThrown
    await expect(runInWideEvent({}, () => Promise.reject('no row'))).rejects.toBe('no row');

    expect(readWrittenEvents(write)).toMatchObject([
      { outcome: 'failed', 'error.type': 'NonErrorThrown' },
    ]);
    expect(String(write.mock.calls[0]?.[0])).not.toContain('no row');
  });

  it('keeps the outcome the work set rather than calling it a success', async () => {
    const write = captureWrittenLines();
    const { addWideEventFields, runInWideEvent } = await importFreshAdapter();

    await runInWideEvent({}, () => {
      addWideEventFields({ outcome: 'refused' });
      return Promise.resolve();
    });

    expect(readWrittenEvents(write)).toMatchObject([
      { outcome: 'refused', 'refusal.reason': 'unexplained' },
    ]);
  });
});

describe('addWideEventFields', () => {
  it('writes nothing for a field added outside any event', async () => {
    const write = captureWrittenLines();
    const { addWideEventFields } = await importFreshAdapter();

    addWideEventFields({ 'late.failure': 'TypeError' });

    expect(write).not.toHaveBeenCalled();
    expect(spanRecorder.recordAttributesOnActiveSpan).not.toHaveBeenCalled();
  });

  it('writes nothing for a field added after its event left, so the request keeps one line', async () => {
    const write = captureWrittenLines();
    const { addWideEventFields, runInWideEvent } = await importFreshAdapter();
    let lateWork: Promise<void> = Promise.resolve();

    await runInWideEvent({ 'request.id': 'answered' }, () => {
      lateWork = new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      }).then(() => {
        addWideEventFields({ 'late.failure': 'AggregateError' });
      });
      return Promise.resolve();
    });
    await lateWork;

    const writtenEvents = readWrittenEvents(write);
    expect(writtenEvents).toMatchObject([{ 'request.id': 'answered', outcome: 'success' }]);
    expect(writtenEvents[0]).not.toHaveProperty('late.failure');
    expect(spanRecorder.recordAttributesOnActiveSpan).toHaveBeenCalledOnce();
  });
});

describe('measureOutboundCall', () => {
  it('adds the count, the time and the failures of each call to the event', async () => {
    const write = captureWrittenLines();
    vi.spyOn(performance, 'now').mockReturnValue(5_000);
    const { measureOutboundCall, runInWideEvent } = await importFreshAdapter();

    const answer = await runInWideEvent({}, async () => {
      const read = await measureOutboundCall('database', async () => await Promise.resolve('rows'));
      await measureOutboundCall('database', async () => {
        await Promise.reject(new Error('lost'));
      }).catch(() => undefined);
      return read;
    });

    expect(answer).toBe('rows');
    expect(readWrittenEvents(write)).toMatchObject([
      { 'database.calls': 2, 'database.duration_ms': 0, 'database.failures': 1 },
    ]);
  });

  it('passes the answer and the failure through outside any event', async () => {
    const { measureOutboundCall } = await importFreshAdapter();
    const lost = new Error('lost');

    await expect(measureOutboundCall('database', () => Promise.resolve('rows'))).resolves.toBe(
      'rows',
    );
    await expect(measureOutboundCall('database', () => Promise.reject(lost))).rejects.toBe(lost);
  });
});

describe('countInWideEvent', () => {
  it('adds each amount to the count the event holds, and nothing outside any event', async () => {
    const write = captureWrittenLines();
    const { countInWideEvent, runInWideEvent } = await importFreshAdapter();

    countInWideEvent('rows.retries', 5);
    await runInWideEvent({}, () => {
      countInWideEvent('rows.retries', 1);
      countInWideEvent('rows.retries', 2);
      return Promise.resolve();
    });

    expect(readWrittenEvents(write)).toMatchObject([{ 'rows.retries': 3 }]);
  });
});
