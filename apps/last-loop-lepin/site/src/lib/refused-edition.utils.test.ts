import { describe, expect, it } from 'vitest';
import { ApiError } from './api-error';
import { isRefusedForDeletedEdition } from './refused-edition.utils';

// @FollowsBlueprint test-pure-unit
describe('isRefusedForDeletedEdition', () => {
  it.each([
    [new ApiError(404, { error: 'edition-not-found', opensAt: null }), true],
    [new ApiError(404, { error: 'request-not-found', opensAt: null }), false],
    [new ApiError(500, null), false],
    [new TypeError('Failed to fetch'), false],
  ])('reads %o as a deleted edition: %s', (error, isRefused) => {
    expect(isRefusedForDeletedEdition(error)).toBe(isRefused);
  });
});
