import { Hono } from 'hono';
import { validator } from 'hono/validator';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addWideEventFields, buildWideEventRun } from './wide-event.adapter';
import type { MiddlewareHandler } from 'hono';
import { buildWideEventRecording } from './wide-event.middleware';

const TRACE_ID = '0123456789abcdef0123456789abcdef';
const runInWideEvent = buildWideEventRun({ serviceName: 'an-api', recordOnSpan: vi.fn() });
const recordWideEvents = buildWideEventRecording(runInWideEvent, () => null);
const UUID_PATTERN = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;
const INTERNAL_SERVER_ERROR_STATUS = 500;

function captureWrittenLines() {
  return vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
}

function readWrittenEvents(write: ReturnType<typeof captureWrittenLines>): unknown[] {
  return write.mock.calls.map(([line]) => {
    const writtenEvent: unknown = JSON.parse(String(line));
    return writtenEvent;
  });
}

function buildRecordedApp(recording: MiddlewareHandler = recordWideEvents): Hono {
  const rows = new Hono()
    .get('/:rowId', (context) => {
      addWideEventFields({ 'rows.read': 1 });
      return context.json({ ok: true });
    })
    .get('/:rowId/missing', (context) => context.json({ error: 'row-not-found' }, 404));
  return new Hono()
    .use('*', recording)
    .onError((_failure, context) =>
      context.text('Internal Server Error', INTERNAL_SERVER_ERROR_STATUS),
    )
    .route('/api/rows', rows)
    .get('/api/fail', () => {
      throw new TypeError('cannot read the row');
    });
}

afterEach(() => {
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-middleware-integration
describe('recordWideEvents', () => {
  it('writes one event per request with its route, status, outcome and the fields its handlers added', async () => {
    const write = captureWrittenLines();

    const response = await buildRecordedApp().request('/api/rows/42?search=secret');

    expect(response.status).toBe(200);
    const events = readWrittenEvents(write);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      'service.name': 'an-api',
      'event.kind': 'http',
      'request.id': expect.stringMatching(UUID_PATTERN),
      'http.request.method': 'GET',
      'http.route': '/api/rows/:rowId',
      'http.response.status_code': 200,
      duration_ms: expect.any(Number),
      outcome: 'success',
      'rows.read': 1,
    });
    expect(JSON.stringify(events[0])).not.toContain('secret');
  });

  it('measures the time the handlers took, and reads no body of an answer that refuses nothing', async () => {
    const write = captureWrittenLines();
    vi.spyOn(performance, 'now').mockReturnValueOnce(1000).mockReturnValue(1040);
    const clone = vi.spyOn(Response.prototype, 'clone');

    await buildRecordedApp().request('/api/rows/42');

    expect(readWrittenEvents(write)).toMatchObject([{ duration_ms: 40 }]);
    expect(clone).not.toHaveBeenCalled();
  });

  it('records a refusal as refused, with no error fields', async () => {
    const write = captureWrittenLines();

    const response = await buildRecordedApp().request('/api/rows/42/missing');

    expect(response.status).toBe(404);
    const [event] = readWrittenEvents(write);
    expect(event).toMatchObject({
      'http.route': '/api/rows/:rowId/missing',
      'http.response.status_code': 404,
      outcome: 'refused',
      'refusal.reason': 'row-not-found',
    });
    expect(event).not.toHaveProperty('error.type');
  });

  it('calls a refusal whose answer gives no reason unexplained, a malformed body included', async () => {
    const write = captureWrittenLines();
    const app = new Hono()
      .use('*', recordWideEvents)
      .get('/api/closed', (context) => context.text('Forbidden', 403))
      .post(
        '/api/parsed',
        validator('json', () => ({})),
        (context) => context.text('ok'),
      );

    const response = await app.request('/api/closed');
    await app.request('/api/parsed', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"email": ada@example.test',
    });

    expect(await response.text()).toBe('Forbidden');
    expect(readWrittenEvents(write)).toMatchObject([
      { 'http.route': '/api/closed', outcome: 'refused', 'refusal.reason': 'unexplained' },
      {
        'http.route': '/api/parsed',
        'http.response.status_code': 400,
        outcome: 'refused',
        'refusal.reason': 'unexplained',
      },
    ]);
  });

  it('keeps the reason a handler added when its answer gives none', async () => {
    const write = captureWrittenLines();
    const app = new Hono().use('*', recordWideEvents).get('/api/full', (context) => {
      addWideEventFields({ 'refusal.reason': 'no-seat-left' });
      return context.text('Full', 409);
    });

    await app.request('/api/full');

    expect(readWrittenEvents(write)).toMatchObject([{ 'refusal.reason': 'no-seat-left' }]);
  });

  it('records the error behind a 500 as error fields', async () => {
    const write = captureWrittenLines();

    const response = await buildRecordedApp().request('/api/fail');

    expect(response.status).toBe(INTERNAL_SERVER_ERROR_STATUS);
    expect(readWrittenEvents(write)).toMatchObject([
      {
        'http.route': '/api/fail',
        'http.response.status_code': INTERNAL_SERVER_ERROR_STATUS,
        outcome: 'failed',
        'error.type': 'TypeError',
        'error.stack': expect.stringContaining('wide-event.middleware.test.ts'),
      },
    ]);
    expect(String(write.mock.calls[0]?.[0])).not.toContain('cannot read the row');
  });

  it('carries the id of the trace the request span belongs to, and leaves it out when none is active', async () => {
    const write = captureWrittenLines();

    await buildRecordedApp(buildWideEventRecording(runInWideEvent, () => TRACE_ID)).request(
      '/api/rows/42',
    );
    await buildRecordedApp(buildWideEventRecording(runInWideEvent, () => null)).request(
      '/api/rows/42',
    );

    const [tracedEvent, untracedEvent] = readWrittenEvents(write);
    expect(tracedEvent).toMatchObject({ 'trace.id': TRACE_ID });
    expect(untracedEvent).not.toHaveProperty('trace.id');
  });
});
