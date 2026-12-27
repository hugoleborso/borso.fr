import { describe, expect, it } from 'vitest';
import { ApiError, isRefusedWith, readFailureCode } from './api-failure.core';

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

describe('isRefusedWith', () => {
  it('knows one refusal from any other failure', () => {
    expect(isRefusedWith(new ApiError(404, 'task-not-found'), 'task-not-found')).toBe(true);
    expect(isRefusedWith(new ApiError(404, 'unexpected-failure'), 'task-not-found')).toBe(false);
    expect(isRefusedWith(new TypeError('offline'), 'task-not-found')).toBe(false);
  });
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
