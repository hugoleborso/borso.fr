import { describe, expect, it } from 'vitest';
import { pickIndexAtRandom } from './random-outcome.adapter';

const DRAWS = 200;
const SIZE = 6;

// @FollowsBlueprint test-node-adapter
describe('pickIndexAtRandom', () => {
  it('draws every index of the range and none outside it', () => {
    const drawn = new Set(Array.from({ length: DRAWS }, () => pickIndexAtRandom(SIZE)));
    expect([...drawn].toSorted((left, right) => left - right)).toEqual([0, 1, 2, 3, 4, 5]);
  });
});
