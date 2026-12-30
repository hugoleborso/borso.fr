import { describe, expect, it } from 'vitest';
import { describeSeatStack } from './seat-stack.core';

// @FollowsBlueprint test-pure-unit
describe('describeSeatStack', () => {
  it('draws every seat up to six, with a chip for each step that hides one', () => {
    const six = [0, 1, 2, 3, 4, 5];
    expect(describeSeatStack(six)).toStrictEqual({ drawn: six, lastIndex: 5, chipCount: 5 });
    expect(describeSeatStack([0])).toStrictEqual({ drawn: [0], lastIndex: 0, chipCount: 0 });
  });

  it('draws five seats of a crowd, then its count at every width', () => {
    expect(describeSeatStack([0, 1, 2, 3, 4, 5, 6])).toStrictEqual({
      drawn: [0, 1, 2, 3, 4],
      lastIndex: 5,
      chipCount: 6,
    });
  });

  it('shows no chip for a game without a seat', () => {
    expect(describeSeatStack([]).chipCount).toBe(0);
  });
});
