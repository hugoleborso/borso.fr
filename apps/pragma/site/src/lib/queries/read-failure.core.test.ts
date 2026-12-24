import { describe, expect, it } from 'vitest';
import { selectReadFailure } from './read-failure.core';

const CUT = new Error('cut');

// @FollowsBlueprint test-pure-unit
describe('selectReadFailure', () => {
  it('gives the error of a read that failed', () => {
    expect(selectReadFailure({ status: 'error', error: CUT })).toEqual({
      status: 'error',
      error: CUT,
    });
  });

  it.each([
    undefined,
    { status: 'success', error: null },
    { status: 'pending', error: null },
  ] as const)('gives nothing for %o', (state) => {
    expect(selectReadFailure(state)).toBeNull();
  });
});
