import { describe, expect, it } from 'vitest';
import { listBurstPieces } from './celebration-burst.core';

// @FollowsBlueprint test-pure-unit
describe('listBurstPieces', () => {
  it('is empty for a celebration with no burst', () => {
    expect(listBurstPieces('none')).toEqual([]);
  });

  it('sends 16 sparks all around, near and far in turn', () => {
    const sparks = listBurstPieces('sparks');
    expect(sparks).toHaveLength(16);
    expect(sparks[0]).toEqual({
      id: 'sparks-0',
      tint: 'first',
      offsetXPixels: 84,
      offsetYPixels: 0,
      dropPixels: 0,
      turnDegrees: 0,
      delayMilliseconds: 0,
    });
    expect(sparks.slice(0, 4).map((spark) => spark.tint)).toEqual([
      'first',
      'second',
      'third',
      'first',
    ]);
    expect(sparks[5]).toEqual({
      id: 'sparks-5',
      tint: 'third',
      offsetXPixels: -44,
      offsetYPixels: 107,
      dropPixels: 0,
      turnDegrees: 325,
      delayMilliseconds: 0,
    });
  });

  it('throws 30 confetti upwards, one after the other, then drops them', () => {
    const confetti = listBurstPieces('confetti');
    expect(confetti).toHaveLength(30);
    expect(confetti.every((piece) => piece.offsetYPixels < 0)).toBe(true);
    expect(confetti[4]).toEqual({
      id: 'confetti-4',
      tint: 'second',
      offsetXPixels: -79,
      offsetYPixels: -55,
      dropPixels: 220,
      turnDegrees: 188,
      delayMilliseconds: 56,
    });
  });
});
