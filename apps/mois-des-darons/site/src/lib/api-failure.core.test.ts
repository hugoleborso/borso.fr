import { describe, expect, it } from 'vitest';
import { ApiError, readFailureCode } from './api-failure.core';

// @FollowsBlueprint test-pure-unit
describe('readFailureCode', () => {
  it('reads the code the API answered', () => {
    expect(readFailureCode({ error: 'pseudo-taken' })).toBe('pseudo-taken');
  });

  it.each([null, '<html>', { error: 42 }, {}])(
    'reads an unexpected failure in a body that holds no code, such as %j',
    (body) => {
      expect(readFailureCode(body)).toBe('unexpected-failure');
    },
  );
});

describe('ApiError', () => {
  it('carries the status and the code, and names itself', () => {
    const failure = new ApiError(409, 'pseudo-taken');
    expect(failure).toMatchObject({
      name: 'ApiError',
      status: 409,
      code: 'pseudo-taken',
      message: 'pseudo-taken',
    });
  });
});
