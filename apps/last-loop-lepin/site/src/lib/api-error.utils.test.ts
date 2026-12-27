import { describe, expect, it } from 'vitest';
import { ApiError } from './api-error';
import { isNotFoundError } from './api-error.utils';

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
