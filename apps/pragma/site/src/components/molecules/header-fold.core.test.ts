import { describe, expect, it } from 'vitest';
import { shouldFoldHeader } from './header-fold.core';

const LONG_LIST = { scrollRoomPx: 900, headerHeightPx: 180 };

// @FollowsBlueprint test-pure-unit
describe('the header over a list', () => {
  it('folds once the list has moved past a trembling thumb', () => {
    expect(shouldFoldHeader({ ...LONG_LIST, isFolded: false, scrolledPx: 8 })).toBe(false);
    expect(shouldFoldHeader({ ...LONG_LIST, isFolded: false, scrolledPx: 9 })).toBe(true);
  });

  it('stays folded until the list is back at its top', () => {
    expect(shouldFoldHeader({ ...LONG_LIST, isFolded: true, scrolledPx: 1 })).toBe(true);
    expect(shouldFoldHeader({ ...LONG_LIST, isFolded: true, scrolledPx: 0 })).toBe(false);
    expect(shouldFoldHeader({ ...LONG_LIST, isFolded: true, scrolledPx: -20 })).toBe(false);
  });

  it('never folds over a list that would fit once the header gave its room', () => {
    const shortList = { isFolded: false, scrolledPx: 100, headerHeightPx: 180 };
    expect(shouldFoldHeader({ ...shortList, scrollRoomPx: 188 })).toBe(false);
    expect(shouldFoldHeader({ ...shortList, scrollRoomPx: 189 })).toBe(true);
  });
});
