import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { describeFailedQuery } from './failed-query.core';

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
