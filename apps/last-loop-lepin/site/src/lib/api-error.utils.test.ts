import { describe, expect, it } from 'vitest';
import { ApiError } from './api-error';
import { isNotFoundError, isOutdatedViewError } from './api-error.utils';

// @FollowsBlueprint test-pure-unit
describe('isNotFoundError', () => {
  it('recognises the answer of a server that knows no such thing', () => {
    expect(isNotFoundError(new ApiError(404, null))).toBe(true);
  });

  it('refuses a read that failed for another reason', () => {
    expect(isNotFoundError(new ApiError(503, null))).toBe(false);
    expect(isNotFoundError(new TypeError('Failed to fetch'))).toBe(false);
    expect(isNotFoundError(null)).toBe(false);
  });
});

describe('isOutdatedViewError', () => {
  it.each([404, 409])('reads a %s as a thing that changed on the server meanwhile', (status) => {
    expect(isOutdatedViewError(new ApiError(status, null))).toBe(true);
  });

  it('refuses any other failure', () => {
    expect(isOutdatedViewError(new ApiError(500, null))).toBe(false);
    expect(isOutdatedViewError(new TypeError('Failed to fetch'))).toBe(false);
  });
});
