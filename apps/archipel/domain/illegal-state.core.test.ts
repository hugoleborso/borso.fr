import { describe, expect, it } from 'vitest';
import { IllegalStateError } from './illegal-state.core';

// @FollowsBlueprint test-pure-unit
describe('IllegalStateError', () => {
  it('names itself so a log tells a broken invariant from a refused move', () => {
    const error = new IllegalStateError('No seat 9 at this table');
    expect([error.name, error.message, error instanceof Error]).toEqual([
      'IllegalStateError',
      'No seat 9 at this table',
      true,
    ]);
  });
});
