import { describe, expect, it } from 'vitest';
import { isPlayerNameWellFormed, isSamePlayer } from './player-name.core';

// @FollowsBlueprint test-pure-unit
describe('isPlayerNameWellFormed', () => {
  it.each([
    ['ab', true],
    ['Invented_Reader-7', true],
    ['a'.repeat(30), true],
    ['a'.repeat(31), false],
    ['a', false],
    ['', false],
    ['..', false],
    ['one/two', false],
    ['one two', false],
  ])('answers %s with %s', (playerName, isWellFormed) => {
    expect(isPlayerNameWellFormed(playerName)).toBe(isWellFormed);
  });
});

describe('isSamePlayer', () => {
  it('ignores the case and nothing else', () => {
    expect(isSamePlayer('InventedReader', 'inventedreader')).toBe(true);
    expect(isSamePlayer('inventedreader', 'INVENTEDREADER')).toBe(true);
    expect(isSamePlayer('InventedReader', 'invented-reader')).toBe(false);
  });
});
