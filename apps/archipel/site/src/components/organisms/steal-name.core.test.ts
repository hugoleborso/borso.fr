import { describe, expect, it } from 'vitest';
import { deriveStealNameRoom, selectStealNameSize } from './steal-name.core';

// @FollowsBlueprint test-pure-unit
describe('deriveStealNameRoom', () => {
  it.each([
    [1, 335],
    [2, 155.5],
    [3, 95.67],
  ])('leaves a name, with %i cards in a row at 375, %d px', (cardsPerRow, pixels) => {
    expect(deriveStealNameRoom(cardsPerRow)).toBeCloseTo(pixels, 2);
  });
});

describe('selectStealNameSize', () => {
  it.each([
    ['kk', 14, 'usual'],
    ['kk', 13, 'small'],
    ['kk', 12, 'smallest'],
    ['kk', 11, 'usual'],
    ['Bartholomé Grandchampagn', deriveStealNameRoom(3), 'smallest'],
    ['Bartholomé Grandchampagn', deriveStealNameRoom(2), 'usual'],
    ['Wilhelmina Oppenheimer-W', deriveStealNameRoom(3), 'usual'],
  ])('writes « %s » in %d px at the %s size', (name, roomPixels, size) => {
    expect(selectStealNameSize(name, roomPixels)).toBe(size);
  });
});
