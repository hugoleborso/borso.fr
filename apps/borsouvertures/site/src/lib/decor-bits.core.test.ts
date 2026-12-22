import { describe, expect, it } from 'vitest';
import { listDecorBits } from './decor-bits.core';

const SPEC = {
  count: 3,
  seed: 5,
  area: { left: 10, top: 100, width: 200, height: 50 },
  size: 4,
  tiltDegrees: 90,
  delayMs: { start: 300, spread: 100, step: 1000 },
};

// @FollowsBlueprint test-pure-unit
describe('listDecorBits', () => {
  it('draws the same scatter for the same seed and another for another', () => {
    expect(listDecorBits(SPEC)).toEqual([
      { id: 'bit-0', order: 0, x: 73.2, y: 116.6, turnDegrees: 13, size: 5.1, delay: '317ms' },
      { id: 'bit-1', order: 1, x: 78.5, y: 133.8, turnDegrees: -38, size: 5.6, delay: '1381ms' },
      { id: 'bit-2', order: 2, x: 158.5, y: 106.5, turnDegrees: 28, size: 3.6, delay: '2362ms' },
    ]);
    expect(listDecorBits({ ...SPEC, seed: 6 })).not.toEqual(listDecorBits(SPEC));
  });

  it('spreads the bits over the whole area, one per cell', () => {
    const area = { left: 0, top: 0, width: 3, height: 5 };
    const cells = listDecorBits({ ...SPEC, count: 15, area }).map(
      (bit) => `${String(Math.floor(bit.x))}-${String(Math.floor(bit.y))}`,
    );
    expect(new Set(cells).size).toBe(15);
  });
});
