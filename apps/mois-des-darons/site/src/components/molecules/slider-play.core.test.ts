import { describe, expect, it } from 'vitest';
import { playNextPosition } from './slider-play.core';

// @FollowsBlueprint test-pure-unit
describe('playNextPosition', () => {
  it('moves on by one, and is over once it reaches the last position', () => {
    expect(playNextPosition(0, 2)).toEqual({ position: 1, isOver: false });
    expect(playNextPosition(1, 2)).toEqual({ position: 2, isOver: true });
  });

  it('is over at once on a slider of one position', () => {
    expect(playNextPosition(0, 0)).toEqual({ position: 1, isOver: true });
  });
});
