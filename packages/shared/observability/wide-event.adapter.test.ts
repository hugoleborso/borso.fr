/**
 * @vitest-environment node
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addWideEventFields,
  buildWideEventRun,
  countInWideEvent,
  findOpenWideEvent,
  measureOutboundCall,
  type RunInWideEvent,
} from './wide-event.adapter';

const spanRecorder = { recordAttributesOnActiveSpan: vi.fn() };

function buildFreshRun(): RunInWideEvent {
  return buildWideEventRun({
    serviceName: 'an-api',
    recordOnSpan: spanRecorder.recordAttributesOnActiveSpan,
  });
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
  vi.stubEnv('SENTRY_RELEASE', '0123abcd');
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
    const runInWideEvent = buildFreshRun();

    const answer = await runInWideEvent({ 'event.kind': 'scheduled' }, async () => {
      addWideEventFields({ 'job.failed_steps': ['first'] });
      await Promise.resolve();
      addWideEventFields({ 'job.failed_steps': ['second'] });
      return 'done';
    });

    const expectedEvent = {
      'service.name': 'an-api',
      'service.stage': 'preview',
      'service.version': '0123abcd',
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

  it('leaves the stage and the version out when the environment sets empty ones', async () => {
    vi.stubEnv('STAGE', '');
    vi.stubEnv('SENTRY_RELEASE', '');
    const write = captureWrittenLines();
    const runInWideEvent = buildFreshRun();

    await runInWideEvent({}, () => Promise.resolve());

    const [event] = readWrittenEvents(write);
    expect(event).not.toHaveProperty('service.stage');
    expect(event).not.toHaveProperty('service.version');
  });

  it('marks only the first event of an instance as a cold start', async () => {
    const write = captureWrittenLines();
    const runInWideEvent = buildFreshRun();

    await runInWideEvent({}, () => Promise.resolve());
    await runInWideEvent({}, () => Promise.resolve());

    expect(readWrittenEvents(write)).toMatchObject([
      { 'lambda.cold_start': true },
      { 'lambda.cold_start': false },
    ]);
  });

  it('names the request an event was opened inside as its parent, and no parent for any other', async () => {
    const write = captureWrittenLines();
    const runInWideEvent = buildFreshRun();

    await runInWideEvent({ 'request.id': 'batch' }, () =>
      runInWideEvent({ 'request.id': 'read' }, () => Promise.resolve()),
    );

    const [read, batch] = readWrittenEvents(write);
    expect(read).toMatchObject({ 'request.id': 'read', 'request.parent_id': 'batch' });
    expect(batch).not.toHaveProperty('request.parent_id');
  });

  it('records the failure of work that threw and throws it on', async () => {
    const write = captureWrittenLines();
    const runInWideEvent = buildFreshRun();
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

  it('records a thrown value that is not an error, never its text', async () => {
    const write = captureWrittenLines();
    const runInWideEvent = buildFreshRun();

    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- this case is exactly the non-Error value describeThrownValue names NonErrorThrown
    await expect(runInWideEvent({}, () => Promise.reject('no row'))).rejects.toBe('no row');

    expect(readWrittenEvents(write)).toMatchObject([
      { outcome: 'failed', 'error.type': 'NonErrorThrown' },
    ]);
    expect(String(write.mock.calls[0]?.[0])).not.toContain('no row');
  });

  it('keeps the outcome the work set rather than calling it a success', async () => {
    const write = captureWrittenLines();
    const runInWideEvent = buildFreshRun();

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

    addWideEventFields({ 'late.failure': 'TypeError' });

    expect(write).not.toHaveBeenCalled();
  });

  it('writes nothing for a field added after its event left, so the request keeps one line', async () => {
    const write = captureWrittenLines();
    const runInWideEvent = buildFreshRun();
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
  });
});

describe('countInWideEvent', () => {
  it('sums every amount counted inside one event into its line', async () => {
    const write = captureWrittenLines();
    const runInWideEvent = buildFreshRun();

    await runInWideEvent({ 'request.id': 'retried' }, () => {
      countInWideEvent('conflict_retries', 1);
      countInWideEvent('conflict_retries', 2);
      return Promise.resolve();
    });

    expect(readWrittenEvents(write)).toMatchObject([{ conflict_retries: 3 }]);
  });

  it('writes nothing for a count made outside any event', async () => {
    const write = captureWrittenLines();

    countInWideEvent('conflict_retries', 1);

    expect(write).not.toHaveBeenCalled();
  });
});

describe('findOpenWideEvent', () => {
  it('gives the open event with each write made outside since it opened, and none outside any event', async () => {
    captureWrittenLines();
    const runInWideEvent = buildFreshRun();

    const [before, after] = await runInWideEvent({}, async () => {
      const writesBefore = [...(findOpenWideEvent()?.outsideWrites ?? ['no event'])];
      await measureOutboundCall('push_service', () => Promise.resolve(201));
      return [writesBefore, findOpenWideEvent()?.outsideWrites];
    });

    expect(before).toEqual([]);
    expect(after).toEqual(['push_service']);
    expect(findOpenWideEvent()).toBeUndefined();
  });
});

const isRefused = (status: number): boolean => status >= 400;

describe('measureOutboundCall', () => {
  it('adds the count, the time and the failures of each call to the event', async () => {
    const write = captureWrittenLines();
    vi.spyOn(performance, 'now').mockReturnValue(5_000);
    const runInWideEvent = buildFreshRun();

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

  it('counts an answer that says it failed as a failure, and still answers it', async () => {
    const write = captureWrittenLines();
    const runInWideEvent = buildFreshRun();

    const answers = await runInWideEvent({}, async () => [
      await measureOutboundCall('push_service', () => Promise.resolve(201), isRefused),
      await measureOutboundCall('push_service', () => Promise.resolve(202), isRefused),
      await measureOutboundCall('push_service', () => Promise.resolve(500), isRefused),
    ]);

    expect(answers).toEqual([201, 202, 500]);
    expect(readWrittenEvents(write)).toMatchObject([
      { 'push_service.calls': 3, 'push_service.failures': 1 },
    ]);
  });

  it('passes the answer and the failure through outside any event', async () => {
    const lost = new Error('lost');

    await expect(measureOutboundCall('database', () => Promise.resolve('rows'))).resolves.toBe(
      'rows',
    );
    await expect(measureOutboundCall('database', () => Promise.reject(lost))).rejects.toBe(lost);
  });
});
