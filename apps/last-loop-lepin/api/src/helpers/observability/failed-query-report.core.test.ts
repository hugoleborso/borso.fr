import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { redactFailedQuery, type SentError } from './failed-query-report.core';

const SECRET = 'reset-password:the-token';
const STATEMENT = 'insert into "rows" ("email") values ($1)';

function buildFailedQuery(): DrizzleQueryError {
  const refusal = Object.assign(new Error(`refused the value "${SECRET}"`), { code: '23505' });
  refusal.name = 'PostgresError';
  return new DrizzleQueryError(STATEMENT, [SECRET], refusal);
}

function sentError(values: NonNullable<SentError['exception']>['values']): SentError {
  return { type: undefined, event_id: 'event-1', exception: { values } };
}

// @FollowsBlueprint test-pure-unit
describe('redactFailedQuery', () => {
  const failedQuery = buildFailedQuery();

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
        values: [
          { type: 'FailedQuery', value: `PostgresError code=23505, in: ${STATEMENT}`, stacktrace },
        ],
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
      ).toStrictEqual([
        { type: 'FailedQuery', value: `PostgresError code=23505, in: ${STATEMENT}` },
      ]);
    },
  );

  it('sends every other event as it is', () => {
    const event = sentError([{ type: 'Error', value: 'boom' }]);

    expect(redactFailedQuery(event, { originalException: new Error('boom') })).toBe(event);
    expect(redactFailedQuery(event, {})).toBe(event);
  });
});
