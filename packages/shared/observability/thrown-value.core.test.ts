import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { describeThrownValue } from './thrown-value.core';

function buildNamedFailure(): Error {
  const failure = new TypeError('cannot read the row');
  failure.stack = 'TypeError: cannot read the row\n    at rows.service.ts:12';
  return failure;
}

// @FollowsBlueprint test-pure-unit
describe('describeThrownValue', () => {
  it('names an error after its class and keeps its message and stack', () => {
    expect(describeThrownValue(buildNamedFailure())).toEqual({
      type: 'TypeError',
      message: 'cannot read the row',
      stack: 'TypeError: cannot read the row\n    at rows.service.ts:12',
    });
  });

  it('describes a failed query by its statement, with no parameter in its message or its stack', () => {
    const failure = new DrizzleQueryError('select $1', ['secret']);

    const described = describeThrownValue(failure);

    expect(described).toStrictEqual({
      type: 'FailedQuery',
      message: 'no driver error, in: select $1',
      stack: expect.stringMatching(/^FailedQuery: no driver error, in: select \$1\n {4}at /),
    });
    expect(described.stack).not.toContain('secret');
  });

  it('describes a thrown value that is not an error by its text, with no stack', () => {
    expect(describeThrownValue('plain refusal')).toEqual({
      type: 'NonErrorThrown',
      message: 'plain refusal',
      stack: undefined,
    });
  });
});
