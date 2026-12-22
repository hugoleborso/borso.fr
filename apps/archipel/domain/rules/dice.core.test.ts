import { describe, expect, it } from 'vitest';
import type { DicePair } from '../dice.types';
import { IllegalStateError } from '../illegal-state.core';
import { BLOCKER_TOTAL, drawBalancedPair, EVERY_DICE_PAIR, hasPair, sumDice } from './dice.core';

function isHeld(dice: DicePair): boolean {
  return hasPair(
    [
      [2, 1],
      [3, 4],
    ],
    dice,
  );
}

// @FollowsBlueprint test-pure-unit
describe('dice', () => {
  it('list each of the 36 ordered pairs once', () => {
    expect(EVERY_DICE_PAIR).toHaveLength(36);
    expect(new Set(EVERY_DICE_PAIR.map((pair) => pair.join('-'))).size).toBe(36);
    expect([EVERY_DICE_PAIR[0], EVERY_DICE_PAIR[1], EVERY_DICE_PAIR[35]]).toEqual([
      [1, 1],
      [1, 2],
      [6, 6],
    ]);
  });

  it('sum two faces, the blocker moving on a seven', () => {
    expect([sumDice([3, 4]), BLOCKER_TOTAL]).toEqual([7, 7]);
  });

  it('take the drawn pair out of the balanced deck', () => {
    expect(
      drawBalancedPair(
        [
          [3, 1],
          [2, 1],
          [6, 6],
        ],
        [2, 1],
      ),
    ).toEqual([
      [3, 1],
      [6, 6],
    ]);
    expect(
      drawBalancedPair(
        [
          [2, 3],
          [2, 1],
        ],
        [2, 1],
      ),
    ).toEqual([[2, 3]]);
  });

  it('say whether the balanced deck still holds a pair, in the order of its two dice', () => {
    expect([isHeld([2, 1]), isHeld([3, 4])]).toEqual([true, true]);
    expect([isHeld([1, 2]), isHeld([2, 4]), isHeld([3, 1])]).toEqual([false, false, false]);
  });

  it('shuffle a fresh balanced deck in once the last pair is drawn', () => {
    expect(drawBalancedPair([[4, 4]], [4, 4])).toBe(EVERY_DICE_PAIR);
  });

  it('refuse a pair the balanced deck no longer holds', () => {
    expect(() => drawBalancedPair([[1, 2]], [2, 1])).toThrow(
      new IllegalStateError('The balanced dice deck holds no 2-1'),
    );
    expect(() => drawBalancedPair([[2, 2]], [2, 1])).toThrow(IllegalStateError);
  });
});
