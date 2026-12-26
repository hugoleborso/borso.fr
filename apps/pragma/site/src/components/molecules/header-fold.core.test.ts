import { describe, expect, it } from 'vitest';
import { computeHeightGivenByFold, shouldFoldHeader } from './header-fold.core';

const LONG_LIST = { scrollRoomPx: 900, foldGivesPx: 62 };

// @FollowsBlueprint test-pure-unit
describe('the header over a list', () => {
  it('folds once the list has moved past a trembling thumb', () => {
    expect(shouldFoldHeader(false, { ...LONG_LIST, scrolledPx: 8 })).toBe(false);
    expect(shouldFoldHeader(false, { ...LONG_LIST, scrolledPx: 9 })).toBe(true);
  });

  it('stays folded until the list is back at its top', () => {
    expect(shouldFoldHeader(true, { ...LONG_LIST, scrolledPx: 1 })).toBe(true);
    expect(shouldFoldHeader(true, { ...LONG_LIST, scrolledPx: 0 })).toBe(false);
    expect(shouldFoldHeader(true, { ...LONG_LIST, scrolledPx: -20 })).toBe(false);
  });

  it('never folds over a list that would fit once the header gave its room', () => {
    const shortList = { scrolledPx: 60, foldGivesPx: 62 };
    expect(shouldFoldHeader(false, { ...shortList, scrollRoomPx: 70 })).toBe(false);
    expect(shouldFoldHeader(false, { ...shortList, scrollRoomPx: 71 })).toBe(true);
  });

  it('gives all that stands above the tabs but the line of the title', () => {
    const parts = { headerContentTop: 8, tabsTop: 114, titleLineHeight: 44 };
    expect(computeHeightGivenByFold(parts)).toBe(62);
  });
});
