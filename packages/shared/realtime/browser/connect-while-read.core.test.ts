import { describe, expect, it } from 'vitest';
import { isConnectionUsed } from './connect-while-read.core';

// @FollowsBlueprint test-pure-unit
describe('isConnectionUsed', () => {
  it.each([
    [true, 1, true],
    [true, 0, false],
    [false, 1, false],
  ])(
    'for a page displayed: %s, with %i component reading: %s',
    (hasBeenDisplayed, readerCount, isUsed) => {
      expect(isConnectionUsed({ hasBeenDisplayed, readerCount })).toBe(isUsed);
    },
  );
});
