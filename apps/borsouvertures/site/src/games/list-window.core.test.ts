import { describe, expect, it } from 'vitest';
import { selectFirstVisibleRow, selectListWindow } from './list-window.core';

// @FollowsBlueprint test-pure-unit
describe('selectFirstVisibleRow', () => {
  it.each([
    [200, 0],
    [0, 0],
    [-199, 0],
    [-200, 2],
    [-399, 2],
    [-400, 4],
    [-99_999, 98],
  ])('moves by steps of two rows, for a list whose top is at %d', (top, row) => {
    expect(selectFirstVisibleRow({ top, height: 10_000 }, 100)).toBe(row);
  });

  it('stays on the last row when the list became shorter', () => {
    expect(selectFirstVisibleRow({ top: -20_000, height: 10_000 }, 9)).toBe(8);
    expect(selectFirstVisibleRow({ top: -20_000, height: 10_000 }, 0)).toBe(0);
  });

  it('starts at the top for a list not drawn yet, or hidden', () => {
    expect(selectFirstVisibleRow(undefined, 100)).toBe(0);
    expect(selectFirstVisibleRow({ top: -500, height: 0 }, 100)).toBe(0);
  });
});

describe('selectListWindow', () => {
  it.each([
    [0, 5000, 0, 32],
    [8, 5000, 0, 32],
    [10, 5000, 2, 34],
    [4998, 5000, 4990, 5000],
    [0, 3, 0, 3],
  ])('draws 32 rows around row %d of %d', (firstVisibleRow, rowCount, start, end) => {
    expect(selectListWindow(firstVisibleRow, rowCount)).toEqual({ start, end });
  });
});
