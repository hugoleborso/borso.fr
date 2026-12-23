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
  mergeWideEventFields,
  selectLambdaRequestId,
  selectRefusalReason,
  selectRequestId,
  selectRequestOutcome,
  serializeWideEvent,
} from './wide-event.core';

const SERVICE = { stage: 'prod', version: 'abc123' };
const ANONYMOUS_SERVICE = { stage: undefined, version: undefined };
const REQUEST_ID = '6f1c5b9e-0000-4000-8000-000000000001';

function buildNamedFailure(): Error {
  const failure = new TypeError('cannot read the song');
  failure.stack = 'TypeError: cannot read the song\n    at songs.service.ts:12';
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
  it('names an error after its class and keeps its message and stack', () => {
    expect(describeThrownValue(buildNamedFailure())).toEqual({
      type: 'TypeError',
      message: 'cannot read the song',
      code: undefined,
      stack: 'TypeError: cannot read the song\n    at songs.service.ts:12',
    });
  });

  it('describes a thrown value that is not an error by its text, with no stack', () => {
    expect(describeThrownValue('plain refusal')).toEqual({
      type: 'NonErrorThrown',
      message: 'plain refusal',
      stack: undefined,
      code: undefined,
    });
  });
});

describe('buildFailureFields', () => {
  it('marks the event failed and carries the error type, message and stack', () => {
    expect(buildFailureFields(buildNamedFailure())).toEqual({
      outcome: 'failed',
      'error.type': 'TypeError',
      'error.message': 'cannot read the song',
      'error.stack': 'TypeError: cannot read the song\n    at songs.service.ts:12',
    });
  });

  it('leaves the stack out when the thrown value has none', () => {
    expect(buildFailureFields(42)).toStrictEqual({
      outcome: 'failed',
      'error.type': 'NonErrorThrown',
      'error.message': '42',
    });
  });
});

describe('buildServiceFields', () => {
  it('names the service, its stage and its release', () => {
    expect(buildServiceFields(SERVICE)).toEqual({
      'service.name': 'pragma-api',
      'service.stage': 'prod',
      'service.version': 'abc123',
    });
  });

  it('leaves out a stage and a release the environment does not set', () => {
    expect(buildServiceFields(ANONYMOUS_SERVICE)).toStrictEqual({ 'service.name': 'pragma-api' });
  });
});

describe('buildOpeningFields', () => {
  it('opens the first event of an instance with the service and the base fields', () => {
    expect(
      buildOpeningFields(
        { service: SERVICE, isColdStart: true, parentRequestId: undefined },
        { 'event.kind': 'http', 'request.id': REQUEST_ID, 'trace.id': undefined },
      ),
    ).toStrictEqual({
      'service.name': 'pragma-api',
      'service.stage': 'prod',
      'service.version': 'abc123',
      'lambda.cold_start': true,
      'event.kind': 'http',
      'request.id': REQUEST_ID,
    });
  });

  it('names the outer request as the parent of an event opened inside it', () => {
    expect(
      buildOpeningFields(
        { service: ANONYMOUS_SERVICE, isColdStart: false, parentRequestId: 'batch-id' },
        { 'request.id': REQUEST_ID },
      ),
    ).toStrictEqual({
      'service.name': 'pragma-api',
      'lambda.cold_start': false,
      'request.parent_id': 'batch-id',
      'request.id': REQUEST_ID,
    });
  });
});

describe('buildHttpEndingFields', () => {
  it('records the route, status and duration of a successful request', () => {
    expect(
      buildHttpEndingFields({
        route: '/api/songs/:songId',
        status: 200,
        durationMilliseconds: 12,
        failure: undefined,
        refusalBody: undefined,
      }),
    ).toStrictEqual({
      'http.route': '/api/songs/:songId',
      'http.response.status_code': 200,
      duration_ms: 12,
      outcome: 'success',
    });
  });

  it('records a refusal without the error that carried it', () => {
    expect(
      buildHttpEndingFields({
        route: '/api/songs',
        status: 404,
        durationMilliseconds: 3,
        failure: buildNamedFailure(),
        refusalBody: undefined,
      }),
    ).toStrictEqual({
      'http.route': '/api/songs',
      'http.response.status_code': 404,
      duration_ms: 3,
      outcome: 'refused',
    });
  });

  it('records the error that became a 500', () => {
    expect(
      buildHttpEndingFields({
        route: '/api/songs',
        status: 500,
        durationMilliseconds: 7,
        failure: buildNamedFailure(),
        refusalBody: undefined,
      }),
    ).toStrictEqual({
      'http.route': '/api/songs',
      'http.response.status_code': 500,
      duration_ms: 7,
      outcome: 'failed',
      'error.type': 'TypeError',
      'error.message': 'cannot read the song',
      'error.stack': 'TypeError: cannot read the song\n    at songs.service.ts:12',
    });
  });

  it('records a 500 that no thrown error explains as failed, with no error fields', () => {
    expect(
      buildHttpEndingFields({
        route: '/api/songs',
        status: 502,
        durationMilliseconds: 7,
        failure: undefined,
        refusalBody: undefined,
      }),
    ).toStrictEqual({
      'http.route': '/api/songs',
      'http.response.status_code': 502,
      duration_ms: 7,
      outcome: 'failed',
    });
  });
});

describe('buildReturnedFields', () => {
  it('keeps an outcome the work already set', () => {
    expect(buildReturnedFields({ outcome: 'refused' })).toStrictEqual({});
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
        { 'push.failed_hosts': ['web.push.apple.com'], 'member.id': 'member-1' },
        { 'push.failed_hosts': ['fcm.googleapis.com'] },
      ),
    ).toStrictEqual({
      'push.failed_hosts': ['web.push.apple.com', 'fcm.googleapis.com'],
      'member.id': 'member-1',
    });
  });

  it('replaces a single value with the newer one', () => {
    expect(
      mergeWideEventFields({ outcome: 'success' }, { outcome: 'failed', 'free_slots.slots': 4 }),
    ).toStrictEqual({ outcome: 'failed', 'free_slots.slots': 4 });
  });

  it('replaces a single value with a list rather than spreading it', () => {
    expect(
      mergeWideEventFields({ 'mcp.tools': 'list_songs' }, { 'mcp.tools': ['get_song'] }),
    ).toStrictEqual({ 'mcp.tools': ['get_song'] });
  });

  it('replaces a list with a single value rather than appending it', () => {
    expect(
      mergeWideEventFields({ 'mcp.tools': ['list_songs'] }, { 'mcp.tools': 'get_song' }),
    ).toStrictEqual({ 'mcp.tools': 'get_song' });
  });

  it('leaves the held fields untouched', () => {
    const held = { 'product.events': ['take_created'] };

    mergeWideEventFields(held, { 'product.events': ['push_sent'] });

    expect(held).toStrictEqual({ 'product.events': ['take_created'] });
  });
});

describe('selectRequestId', () => {
  it('reads the request id of an event', () => {
    expect(selectRequestId({ 'request.id': REQUEST_ID })).toBe(REQUEST_ID);
  });

  it('answers undefined for an event with no request id', () => {
    expect(selectRequestId({ 'event.kind': 'scheduled' })).toBeUndefined();
  });

  it('answers undefined when the request id is not text', () => {
    expect(selectRequestId({ 'request.id': ['not', 'text'] })).toBeUndefined();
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

function buildStatementFailure(parameters: string): Error {
  const failure = new Error(`Failed query: select 1\nparams: ${parameters}`);
  failure.stack = `Error: ${failure.message}\n    at rows.repository.ts:4\n    at rows.service.ts:9`;
  return failure;
}

describe('describeThrownValue, for a failed statement', () => {
  it('leaves the statement parameters out of the message and the stack, line breaks included', () => {
    expect(describeThrownValue(buildStatementFailure('ada@example.test,first\nsecond'))).toEqual({
      type: 'Error',
      message: 'Failed query: select 1',
      stack: 'Error: Failed query: select 1\n    at rows.repository.ts:4\n    at rows.service.ts:9',
      code: undefined,
    });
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

describe('selectRefusalReason', () => {
  it('reads the code of the refusal, then the reason and the error the answer gives', () => {
    const body = { error: 'not found', reason: 'slug-taken' };
    expect(selectRefusalReason({ code: 'not-host' }, body)).toBe('not-host');
    expect(selectRefusalReason(undefined, body)).toBe('slug-taken');
    expect(selectRefusalReason(null, { error: 'not found' })).toBe('not found');
  });

  it('names a body the input schema refused', () => {
    expect(selectRefusalReason(undefined, { error: { name: 'ZodError', message: '[]' } })).toBe(
      'invalid-input',
    );
    expect(selectRefusalReason(undefined, { error: { name: 'Other' } })).toBeUndefined();
  });

  it('answers nothing for a text that may quote what the person typed', () => {
    expect(selectRefusalReason(undefined, { error: 'row "ada" not found' })).toBeUndefined();
    expect(selectRefusalReason(undefined, { error: '"ada" not found' })).toBeUndefined();
    expect(selectRefusalReason(undefined, 'Unauthorized')).toBeUndefined();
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
    expect(serializeWideEvent({ outcome: 'success', 'product.events': ['take_created'] })).toBe(
      '{"outcome":"success","product.events":["take_created"]}\n',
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
