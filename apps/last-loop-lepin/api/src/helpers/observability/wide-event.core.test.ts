import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import {
  addOutboundCall,
  addToWideEventCount,
  buildFailureFields,
  buildHttpEndingFields,
  buildOpeningFields,
  buildReturnedFields,
  buildServiceFields,
  describeThrownValue,
  dropAbsentValues,
  listKnownTexts,
  mergeWideEventFields,
  selectLambdaRequestId,
  selectRefusalReason,
  selectRequestOutcome,
  serializeWideEvent,
} from './wide-event.core';

const REQUEST_ID = '6f1c5b9e-0000-4000-8000-000000000001';
const FRAME = '    at readRow (/var/task/index.mjs:12:3)';

function buildNamedFailure(): Error {
  const failure = new TypeError('cannot read the row');
  failure.stack = `TypeError: cannot read the row\n${FRAME}`;
  return failure;
}

// @FollowsBlueprint test-pure-unit
describe('selectRequestOutcome', () => {
  it.each([
    [200, 'success'],
    [399, 'success'],
    [400, 'refused'],
    [499, 'refused'],
    [500, 'failed'],
    [503, 'failed'],
  ])('answers status %i as %s', (status, outcome) => {
    expect(selectRequestOutcome(status)).toBe(outcome);
  });
});

describe('describeThrownValue', () => {
  it('names an error after its class and keeps its stack frames, never its message', () => {
    expect(describeThrownValue(buildNamedFailure())).toEqual({
      type: 'TypeError',
      code: undefined,
      stack: FRAME,
    });
  });

  it('describes a failed query by the code of its driver and its frames, with no parameter', () => {
    const refusal = Object.assign(new Error('refused "secret"'), { code: '23505' });
    const described = describeThrownValue(new DrizzleQueryError('select $1', ['secret'], refusal));

    expect(described.code).toBe('23505');
    expect(described.failedQuery).toBe('Error code=23505, in: select $1');
    expect(described.stack).toMatch(/^ {4}at /);
    expect(JSON.stringify(described)).not.toContain('secret');
  });

  it('describes a thrown value that is not an error by that fact alone, never its text', () => {
    expect(describeThrownValue('ada@example.test')).toEqual({
      type: 'NonErrorThrown',
      code: undefined,
      stack: undefined,
    });
  });
});

describe('buildFailureFields', () => {
  it('marks the event failed and carries the error type and stack', () => {
    expect(buildFailureFields(buildNamedFailure())).toEqual({
      outcome: 'failed',
      'error.type': 'TypeError',
      'error.stack': FRAME,
    });
  });

  it('leaves the stack out when the thrown value has none', () => {
    expect(buildFailureFields(42)).toStrictEqual({
      outcome: 'failed',
      'error.type': 'NonErrorThrown',
    });
  });
});

describe('buildServiceFields', () => {
  it('names the service, its stage and its version', () => {
    expect(buildServiceFields({ stage: 'prod', version: '0123abcd' })).toStrictEqual({
      'service.name': 'last-loop-lepin-api',
      'service.stage': 'prod',
      'service.version': '0123abcd',
    });
  });

  it('leaves out a stage and a version the environment does not set', () => {
    expect(buildServiceFields({ stage: undefined, version: undefined })).toStrictEqual({
      'service.name': 'last-loop-lepin-api',
    });
  });
});

describe('buildOpeningFields', () => {
  it('opens the first event of an instance with the service and the base fields', () => {
    expect(
      buildOpeningFields(
        { service: { stage: 'prod', version: undefined }, isColdStart: true },
        { 'event.kind': 'http', 'request.id': REQUEST_ID, 'lambda.request_id': undefined },
      ),
    ).toStrictEqual({
      'service.name': 'last-loop-lepin-api',
      'service.stage': 'prod',
      'lambda.cold_start': true,
      'event.kind': 'http',
      'request.id': REQUEST_ID,
    });
  });

  it('marks a warm event as no cold start', () => {
    expect(
      buildOpeningFields(
        { service: { stage: undefined, version: undefined }, isColdStart: false },
        {},
      ),
    ).toStrictEqual({
      'service.name': 'last-loop-lepin-api',
      'lambda.cold_start': false,
    });
  });
});

describe('buildHttpEndingFields', () => {
  it('records the route, status and duration of a successful request', () => {
    expect(
      buildHttpEndingFields({
        route: '/api/rows/:rowId',
        status: 200,
        durationMilliseconds: 12,
        failure: undefined,
        refusalBody: undefined,
      }),
    ).toStrictEqual({
      'http.route': '/api/rows/:rowId',
      'http.response.status_code': 200,
      duration_ms: 12,
      outcome: 'success',
    });
  });

  it('records a refusal without the error that carried it', () => {
    expect(
      buildHttpEndingFields({
        route: '/api/rows',
        status: 404,
        durationMilliseconds: 3,
        failure: buildNamedFailure(),
        refusalBody: undefined,
      }),
    ).toStrictEqual({
      'http.route': '/api/rows',
      'http.response.status_code': 404,
      duration_ms: 3,
      outcome: 'refused',
    });
  });

  it('records the error that became a 500', () => {
    expect(
      buildHttpEndingFields({
        route: '/api/rows',
        status: 500,
        durationMilliseconds: 7,
        failure: buildNamedFailure(),
        refusalBody: undefined,
      }),
    ).toStrictEqual({
      'http.route': '/api/rows',
      'http.response.status_code': 500,
      duration_ms: 7,
      outcome: 'failed',
      'error.type': 'TypeError',
      'error.stack': FRAME,
    });
  });

  it('records a 500 that no thrown error explains as failed, with no error fields', () => {
    expect(
      buildHttpEndingFields({
        route: '/api/rows',
        status: 502,
        durationMilliseconds: 7,
        failure: undefined,
        refusalBody: undefined,
      }),
    ).toStrictEqual({
      'http.route': '/api/rows',
      'http.response.status_code': 502,
      duration_ms: 7,
      outcome: 'failed',
    });
  });
});

describe('buildReturnedFields', () => {
  it('keeps an outcome and a reason the work already set', () => {
    expect(buildReturnedFields({ outcome: 'failed' })).toStrictEqual({});
    expect(buildReturnedFields({ outcome: 'refused', 'refusal.reason': 'not-host' })).toStrictEqual(
      {},
    );
  });

  it('marks a refusal the work gave no reason for as unexplained', () => {
    expect(buildReturnedFields({ outcome: 'refused' })).toStrictEqual({
      'refusal.reason': 'unexplained',
    });
  });

  it('marks work that returned with no outcome as a success', () => {
    expect(buildReturnedFields({ 'event.kind': 'scheduled' })).toStrictEqual({
      outcome: 'success',
    });
  });
});

describe('mergeWideEventFields', () => {
  it('appends a repeated list fact to the list already held, so no failure is lost', () => {
    expect(
      mergeWideEventFields(
        { 'parameter_store.failed_parameters': ['/a'], 'event.kind': 'http' },
        { 'parameter_store.failed_parameters': ['/b'] },
      ),
    ).toStrictEqual({
      'parameter_store.failed_parameters': ['/a', '/b'],
      'event.kind': 'http',
    });
  });

  it('replaces a single value with the newer one', () => {
    expect(
      mergeWideEventFields({ outcome: 'success' }, { outcome: 'failed', 'rows.count': 4 }),
    ).toStrictEqual({ outcome: 'failed', 'rows.count': 4 });
  });

  it('replaces a single value with a list rather than spreading it', () => {
    expect(mergeWideEventFields({ tags: 'one' }, { tags: ['two'] })).toStrictEqual({
      tags: ['two'],
    });
  });

  it('replaces a list with a single value rather than appending it', () => {
    expect(mergeWideEventFields({ tags: ['one'] }, { tags: 'two' })).toStrictEqual({
      tags: 'two',
    });
  });

  it('leaves the held fields untouched', () => {
    const held = { tags: ['one'] };

    mergeWideEventFields(held, { tags: ['two'] });

    expect(held).toStrictEqual({ tags: ['one'] });
  });
});

describe('addToWideEventCount', () => {
  it('starts a count missing from the event at the amount added', () => {
    expect(addToWideEventCount({ outcome: 'success' }, 'rows.retries', 2)).toStrictEqual({
      outcome: 'success',
      'rows.retries': 2,
    });
  });

  it('adds the amount to the count the event already holds', () => {
    expect(addToWideEventCount({ 'rows.retries': 2 }, 'rows.retries', 3)).toStrictEqual({
      'rows.retries': 5,
    });
  });
});

describe('dropAbsentValues', () => {
  it('keeps every fact that has a value, zero and false included, and drops the others', () => {
    expect(
      dropAbsentValues({ 'a.count': 0, 'a.done': false, 'a.gone': null, 'a.unset': undefined }),
    ).toStrictEqual({ 'a.count': 0, 'a.done': false });
  });
});

const REPOSITORY_FRAMES = [
  '    at PreparedQuery.execute (file:///var/task/node_modules/.pnpm/orm@1.0.0/session.js:41:15)',
  '    at async Object.<anonymous> (/var/task/index.mjs:9:21)',
  '    at async /var/task/index.mjs:7:1',
  '    at node:internal/main:5:2',
].join('\n');

function buildQuotingFailure(message: string): Error {
  const failure = new Error(message);
  failure.stack = `Error: ${message}\n${REPOSITORY_FRAMES}`;
  return failure;
}

describe('describeThrownValue, for a message that quotes a value', () => {
  it.each([
    ['a statement parameter', 'Failed query: select 1\nparams: ada@example.test,first\nsecond'],
    ['a value of the database', 'invalid input syntax for type integer: "ada@example.test"'],
    ['a line shaped like a frame', 'params: hi\n    at 12 rue des Lilas, ada@example.test'],
    ['a whole frame', 'params: hi\n    at ada (/home/ada:1:1)\n    at /home/ada:1:1'],
  ])('keeps the frames of the code and nothing of %s', (_label, message) => {
    expect(describeThrownValue(buildQuotingFailure(message))).toEqual({
      type: 'Error',
      code: undefined,
      stack: REPOSITORY_FRAMES,
    });
  });

  it('keeps only whole frames of a stack that no longer holds the message', () => {
    const failure = buildQuotingFailure('first\n    at 12 rue des Lilas, ada@example.test');
    failure.message = 'renamed';
    failure.stack = `${failure.stack ?? ''}\n    at Ada (/home/ada:1:1) lives here\nhi    at /a:1:1`;

    expect(describeThrownValue(failure).stack).toBe(REPOSITORY_FRAMES);
  });

  it('leaves the stack out when it holds no frame', () => {
    const failure = new Error('cannot read');
    failure.stack = 'Error: cannot read';
    expect(describeThrownValue(failure).stack).toBeUndefined();
  });

  it('keeps an error with no stack without one', () => {
    const failure = new Error('cannot read');
    delete failure.stack;
    expect(describeThrownValue(failure).stack).toBeUndefined();
  });

  it('names the code of the error, or else of its cause', () => {
    const cause = Object.assign(new Error('duplicate key'), { code: '23505' });
    expect(describeThrownValue(cause).code).toBe('23505');
    expect(buildFailureFields(new Error('Failed query', { cause }))).toHaveProperty(
      ['error.code'],
      '23505',
    );
    expect(describeThrownValue(Object.assign(new Error('odd'), { code: 12 })).code).toBeUndefined();
  });
});

describe('listKnownTexts', () => {
  it('lists a text that is known, and nothing for one that is not', () => {
    expect(listKnownTexts('23505')).toStrictEqual(['23505']);
    expect(listKnownTexts(undefined)).toStrictEqual([]);
  });
});

describe('selectRefusalReason', () => {
  it('reads the code of the refusal, then the reason and the error the answer gives', () => {
    const body = { error: 'not-found', reason: 'slug-taken' };
    expect(selectRefusalReason({ code: 'not-host' }, body)).toBe('not-host');
    expect(selectRefusalReason(undefined, body)).toBe('slug-taken');
    expect(selectRefusalReason(null, { error: 'invalid_grant' })).toBe('invalid_grant');
  });

  it('names a body the input schema refused', () => {
    expect(selectRefusalReason(undefined, { error: { name: 'ZodError', message: '[]' } })).toBe(
      'invalid-input',
    );
    expect(selectRefusalReason(undefined, { error: { issues: [] } })).toBe('invalid-input');
    expect(selectRefusalReason(undefined, { error: { name: 'Other' } })).toBeUndefined();
    expect(selectRefusalReason(undefined, { error: { issues: 'none' } })).toBeUndefined();
  });

  it.each([
    'c0ffee00-1111-4222-8333-444455556666',
    'edition has already started; setup is locked',
    'not found',
    'row "ada" not found',
    'ada@example.test',
    'Unauthorized',
    'not-Found',
    '-not-found',
    'not--found',
  ])('answers nothing for %s, an id or a sentence rather than an enumerated word', (error) => {
    expect(selectRefusalReason({ code: error }, { error, reason: error })).toBeUndefined();
    expect(selectRefusalReason(undefined, error)).toBeUndefined();
  });
});

describe('buildHttpEndingFields, for a refusal', () => {
  const ending = {
    route: '/api/rows',
    durationMilliseconds: 3,
    failure: undefined,
    refusalBody: { error: 'row-not-found' },
  };

  it('carries the reason of a refused request, and of no other', () => {
    expect(buildHttpEndingFields({ ...ending, status: 404 })).toStrictEqual({
      'http.route': '/api/rows',
      'http.response.status_code': 404,
      duration_ms: 3,
      'refusal.reason': 'row-not-found',
      outcome: 'refused',
    });
    expect(buildHttpEndingFields({ ...ending, status: 200 })).not.toHaveProperty([
      'refusal.reason',
    ]);
  });
});

describe('addOutboundCall', () => {
  it('adds up the calls, the time and the failures of one dependency', () => {
    const answered = addOutboundCall(
      { outcome: 'success' },
      { dependency: 'database', durationMilliseconds: 12, hasFailed: false },
    );
    expect(answered).toStrictEqual({
      outcome: 'success',
      'database.calls': 1,
      'database.duration_ms': 12,
      'database.failures': 0,
    });
    expect(
      addOutboundCall(answered, {
        dependency: 'database',
        durationMilliseconds: 5,
        hasFailed: true,
      }),
    ).toStrictEqual({
      outcome: 'success',
      'database.calls': 2,
      'database.duration_ms': 17,
      'database.failures': 1,
    });
  });
});

describe('serializeWideEvent', () => {
  it('writes the event as one JSON line', () => {
    expect(serializeWideEvent({ outcome: 'success', tags: ['one'] })).toBe(
      '{"outcome":"success","tags":["one"]}\n',
    );
  });
});

describe('selectLambdaRequestId', () => {
  it('reads the request id the Lambda handler put on the context environment', () => {
    expect(selectLambdaRequestId({ lambdaContext: { awsRequestId: 'aws-request-1' } })).toBe(
      'aws-request-1',
    );
  });

  it.each([
    ['no environment', undefined],
    ['a null environment', null],
    ['an environment that is text', 'lambdaContext'],
    ['a local server environment', { incoming: {}, outgoing: {} }],
    ['a null Lambda context', { lambdaContext: null }],
    ['a Lambda context with no request id', { lambdaContext: {} }],
    ['a request id that is not text', { lambdaContext: { awsRequestId: 7 } }],
  ])('answers undefined for %s', (_label, environment) => {
    expect(selectLambdaRequestId(environment)).toBeUndefined();
  });
});
