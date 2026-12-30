import { describe, expect, it } from 'vitest';
import { isMatrixEmpty } from './mastery-matrix.core';

// @FollowsBlueprint test-pure-unit
describe('isMatrixEmpty', () => {
  it('needs a member and an instrument to have a cell to score', () => {
    expect(isMatrixEmpty([{}], [{}])).toBe(false);
    expect(isMatrixEmpty([], [{}])).toBe(true);
    expect(isMatrixEmpty([{}], [])).toBe(true);
  });
});
