import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { buildFailureFields, describeThrownValue } from './thrown-value.core';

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

describe('buildFailureFields', () => {
  it('marks the event failed and carries the error type, message and stack', () => {
    expect(buildFailureFields(buildNamedFailure())).toEqual({
      outcome: 'failed',
      'error.type': 'TypeError',
      'error.message': 'cannot read the row',
      'error.stack': 'TypeError: cannot read the row\n    at rows.service.ts:12',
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
