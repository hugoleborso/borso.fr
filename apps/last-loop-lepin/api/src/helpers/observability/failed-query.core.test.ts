import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import {
  describeFailedQuery,
  describeFailedQueryStack,
  redactFailedQuery,
  type SentError,
} from './failed-query.core';

const SECRET = 'reset-password:the-token';
const STATEMENT = 'insert into "rows" ("email") values ($1)';
const DRIVER_FACTS =
  'PostgresError code=23505 table_name=rows column_name=email constraint_name=rows_pkey routine=_bt_check_unique';

function buildDriverError(): Error {
  const error = new Error(`refused the value "${SECRET}"`);
  error.name = 'PostgresError';
  return Object.assign(error, {
    code: '23505',
    detail: `Key (email)=(${SECRET}) already exists.`,
    where: `unnamed portal parameter $1 = '${SECRET}'`,
    table_name: 'rows',
    column_name: 'email',
    constraint_name: 'rows_pkey',
    routine: '_bt_check_unique',
  });
}

function buildFailedQuery(cause?: Error): DrizzleQueryError {
  return new DrizzleQueryError(STATEMENT, [SECRET], cause);
}

function sentError(values: NonNullable<SentError['exception']>['values']): SentError {
  return { type: undefined, event_id: 'event-1', exception: { values } };
}

// @FollowsBlueprint test-pure-unit
describe('describeFailedQuery', () => {
  it('keeps the statement and the facts the driver names, and none of its values', () => {
    const description = describeFailedQuery(buildFailedQuery(buildDriverError()));

    expect(description).toStrictEqual({
      type: 'FailedQuery',
      message: `${DRIVER_FACTS}, in: ${STATEMENT}`,
    });
  });

  it('names a failure of the connection by its type and code', () => {
    const cause = Object.assign(new Error('connect 10.0.0.1'), { code: 'ECONNREFUSED' });

    expect(describeFailedQuery(buildFailedQuery(cause))?.message).toBe(
      `Error code=ECONNREFUSED, in: ${STATEMENT}`,
    );
  });

  it('says so when no driver error explains the failure', () => {
    expect(describeFailedQuery(buildFailedQuery())?.message).toBe(
      `no driver error, in: ${STATEMENT}`,
    );
  });

  it('describes a driver error no statement wraps, as a failed commit throws', () => {
    expect(describeFailedQuery(buildDriverError())).toStrictEqual({
      type: 'FailedQuery',
      message: DRIVER_FACTS,
    });
  });

  it('finds a failed query under the errors that wrap it', () => {
    const wrapped = new Error(`outer ${SECRET}`, {
      cause: new Error('middle', { cause: buildFailedQuery(buildDriverError()) }),
    });

    expect(describeFailedQuery(wrapped)?.message).toBe(`${DRIVER_FACTS}, in: ${STATEMENT}`);
  });

  it('answers null for every other thrown value, one whose causes loop included', () => {
    const looping = new Error('looping');
    looping.cause = looping;

    expect(
      [new Error('boom'), looping, 'PostgresError', undefined].map((thrown) =>
        describeFailedQuery(thrown),
      ),
    ).toStrictEqual([null, null, null, null]);
  });
});

describe('describeFailedQueryStack', () => {
  const description = { type: 'FailedQuery', message: 'refused' };

  it('keeps the frames under the new message', () => {
    const error = new Error(`params: ${SECRET}`);
    error.stack = `Error: params: ${SECRET}\n    at rows.repository.ts:12\n    at app.ts:3`;

    expect(describeFailedQueryStack(error, description)).toBe(
      'FailedQuery: refused\n    at rows.repository.ts:12\n    at app.ts:3',
    );
  });

  it.each([
    ['is missing', undefined],
    ['does not open with the message', `Error: other ${SECRET}\n    at app.ts:3`],
  ])('keeps no frame when the stack %s', (_case, stack) => {
    const error = new Error('params');
    if (stack === undefined) delete error.stack;
    else error.stack = stack;

    expect(describeFailedQueryStack(error, description)).toBe('FailedQuery: refused');
  });
});

describe('redactFailedQuery', () => {
  const failedQuery = buildFailedQuery(buildDriverError());

  it('reports one exception with the frames of the failed query, and drops its cause', () => {
    const stacktrace = { frames: [{ filename: 'rows.repository.ts', lineno: 12 }] };
    const event = sentError([
      { type: 'Error', value: `socket closed on ${SECRET}` },
      { type: 'PostgresError', value: SECRET },
      { type: 'Error', value: failedQuery.message, stacktrace },
    ]);

    expect(redactFailedQuery(event, { originalException: failedQuery })).toStrictEqual({
      type: undefined,
      event_id: 'event-1',
      exception: {
        values: [{ type: 'FailedQuery', value: `${DRIVER_FACTS}, in: ${STATEMENT}`, stacktrace }],
      },
    });
  });

  it.each([
    ['no exception', { type: undefined }],
    ['an exception with no value', { type: undefined, exception: {} }],
  ] satisfies readonly (readonly [string, SentError])[])(
    'names the failure on an event holding %s',
    (_case, event) => {
      expect(
        redactFailedQuery(event, { originalException: failedQuery }).exception?.values,
      ).toStrictEqual([{ type: 'FailedQuery', value: `${DRIVER_FACTS}, in: ${STATEMENT}` }]);
    },
  );

  it('sends every other event as it is', () => {
    const event = sentError([{ type: 'Error', value: 'boom' }]);

    expect(redactFailedQuery(event, { originalException: new Error('boom') })).toBe(event);
    expect(redactFailedQuery(event, {})).toBe(event);
  });
});
