import { describe, expect, it } from 'vitest';
import { drawFractionAtRandom, pickIndexAtRandom } from './random-outcome.adapter';

const DRAWS = 200;
const SIZE = 6;

// @FollowsBlueprint test-node-adapter
describe('pickIndexAtRandom', () => {
  it('draws every index of the range and none outside it', () => {
    const drawn = new Set(Array.from({ length: DRAWS }, () => pickIndexAtRandom(SIZE)));
    expect([...drawn].toSorted((left, right) => left - right)).toEqual([0, 1, 2, 3, 4, 5]);
  });
});

describe('drawFractionAtRandom', () => {
  it('draws fractions from zero up to one, never one, spread over the range', () => {
    const drawn = Array.from({ length: DRAWS }, () => drawFractionAtRandom());
    expect(drawn.every((fraction) => fraction >= 0 && fraction < 1)).toBe(true);
    expect(new Set(drawn.map((fraction) => Math.floor(fraction * SIZE))).size).toBe(SIZE);
    expect(drawn.some((fraction) => !Number.isInteger(fraction * SIZE))).toBe(true);
  });
});
