import { describe, expect, it } from 'vitest';
import { deriveStealNameRoom, selectStealNameSize } from './steal-name.core';

// @FollowsBlueprint test-pure-unit
describe('deriveStealNameRoom', () => {
  it.each([
    [1, 343],
    [2, 163.5],
    [3, 103.67],
  ])('leaves a name, with %i cards in a row at 375, %d px', (cardsPerRow, pixels) => {
    expect(deriveStealNameRoom(cardsPerRow)).toBeCloseTo(pixels, 2);
  });
});

describe('selectStealNameSize', () => {
  it.each([
    ['%', 14, 'usual'],
    ['%', 13, 'small'],
    ['%', 12, 'smallest'],
    ['%', 11, 'smallest'],
    ['Bartholomé Grandchampagn', deriveStealNameRoom(3), 'smallest'],
    ['Bartholomé Grandchampagn', deriveStealNameRoom(2), 'usual'],
    ['Wilhelmina Oppenheimer-W', deriveStealNameRoom(3), 'usual'],
    ['Christophe1991', deriveStealNameRoom(3), 'small'],
    ['SCHWARTZMANN', deriveStealNameRoom(3), 'smallest'],
    ['MONTMORENCY', deriveStealNameRoom(3), 'smallest'],
    ['GRANDCHAMPAGNE', deriveStealNameRoom(3), 'smallest'],
  ])('writes « %s » in %d px at the %s size', (name, roomPixels, size) => {
    expect(selectStealNameSize(name, roomPixels)).toBe(size);
  });
});
