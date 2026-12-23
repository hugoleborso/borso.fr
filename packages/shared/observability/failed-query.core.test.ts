import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { describeFailedQuery, redactErrorEvent, type SentError } from './failed-query.core';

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

    expect(description).toBe(`${DRIVER_FACTS}, in: ${STATEMENT}`);
  });

  it('names a failure of the connection by its type and code', () => {
    const cause = Object.assign(new Error('connect 10.0.0.1'), { code: 'ECONNREFUSED' });

    expect(describeFailedQuery(buildFailedQuery(cause))).toBe(
      `Error code=ECONNREFUSED, in: ${STATEMENT}`,
    );
  });

  it('says so when no driver error explains the failure', () => {
    expect(describeFailedQuery(buildFailedQuery())).toBe(`no driver error, in: ${STATEMENT}`);
  });

  it('describes a driver error no statement wraps, as a failed commit throws', () => {
    expect(describeFailedQuery(buildDriverError())).toBe(DRIVER_FACTS);
  });

  it('finds a failed query under the errors that wrap it', () => {
    const wrapped = new Error(`outer ${SECRET}`, {
      cause: new Error('middle', { cause: buildFailedQuery(buildDriverError()) }),
    });

    expect(describeFailedQuery(wrapped)).toBe(`${DRIVER_FACTS}, in: ${STATEMENT}`);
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

describe('redactErrorEvent', () => {
  const failedQuery = buildFailedQuery(buildDriverError());

  it('reports one exception with the frames of the failed query, and drops its cause', () => {
    const stacktrace = { frames: [{ filename: 'rows.repository.ts', lineno: 12 }] };
    const event = sentError([
      { type: 'Error', value: `socket closed on ${SECRET}` },
      { type: 'PostgresError', value: SECRET },
      { type: 'Error', value: failedQuery.message, stacktrace },
    ]);

    expect(redactErrorEvent(event, { originalException: failedQuery })).toStrictEqual({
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
        redactErrorEvent(event, { originalException: failedQuery }).exception?.values,
      ).toStrictEqual([{ type: 'FailedQuery', value: `${DRIVER_FACTS}, in: ${STATEMENT}` }]);
    },
  );

  it.each([
    ['a failed query', failedQuery],
    ['any other failure', new Error('boom')],
  ])(
    'drops what the console printed before %s, and keeps the other breadcrumbs',
    (_case, thrown) => {
      const navigation = { category: 'http', message: 'GET' };
      const event: SentError = {
        type: undefined,
        breadcrumbs: [
          { category: 'console', data: { arguments: [SECRET] } },
          navigation,
          { category: 'console', message: SECRET },
        ],
      };

      expect(redactErrorEvent(event, { originalException: thrown }).breadcrumbs).toStrictEqual([
        navigation,
      ]);
    },
  );

  it('sends every other event as it is', () => {
    const event = sentError([{ type: 'Error', value: 'boom' }]);

    expect(redactErrorEvent(event, { originalException: new Error('boom') })).toBe(event);
    expect(redactErrorEvent(event, {})).toBe(event);
  });
});
