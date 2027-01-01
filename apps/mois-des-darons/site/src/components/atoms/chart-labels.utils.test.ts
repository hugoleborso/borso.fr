import { describe, expect, it } from 'vitest';
import { DAYS, WEEKDAYS } from './chart-drawing.test-utils';
import {
  centerBaseline,
  cutText,
  hasRoomForNames,
  measureText,
  measureWidest,
  placeCategoryNames,
  selectLabelSize,
} from './chart-labels.utils';

const listNames = (categories: typeof DAYS, left: number, right: number) =>
  placeCategoryNames({ categories, left, right, baseline: 88, labelSize: 12 }).map(
    ({ text }) => text,
  );

// @FollowsBlueprint test-pure-unit
describe('measureText', () => {
  it('counts a narrow, a short, a plain, a capital and a wide letter apart', () => {
    expect(['i', 'r', 'a', 'A', 'm'].map((letter) => Math.round(measureText(letter, 100)))).toEqual(
      [27, 35, 58, 74, 95],
    );
    expect(measureText('', 100)).toBe(0);
  });

  it('keeps the widest of several texts', () => {
    expect(measureWidest(['a', 'aa'], 100)).toBeCloseTo(116);
    expect(measureWidest([], 100)).toBe(0);
  });
});

describe('cutText', () => {
  it('leaves a text that fits', () => {
    expect(cutText('aaaa', 232, 100)).toBe('aaaa');
  });

  it('leaves a text that takes all its room', () => {
    expect(cutText('aaaa', measureText('aaaa', 100), 100)).toBe('aaaa');
  });

  it('cuts at the last letter that fits, and never leaves a space before the dots', () => {
    expect(cutText('aaaa', 231, 100)).toBe('aa…');
    expect(cutText('aa aaa', 245, 100)).toBe('aa…');
  });

  it('uses its room to the last pixel', () => {
    expect(cutText('aaaa', measureText('aa…', 100), 100)).toBe('aa…');
  });

  it('keeps one letter in no room at all', () => {
    expect(cutText('aaaa', 0, 100)).toBe('a…');
  });
});

describe('selectLabelSize', () => {
  it('writes larger once both sides of the chart are large', () => {
    expect(selectLabelSize({ width: 420, height: 190 })).toBe(14);
    expect(selectLabelSize({ width: 419, height: 190 })).toBe(12);
    expect(selectLabelSize({ width: 420, height: 189 })).toBe(12);
  });
});

describe('hasRoomForNames', () => {
  it('writes names from 44 pixels of height, whatever the width', () => {
    expect(hasRoomForNames({ width: 10, height: 44 })).toBe(true);
    expect(hasRoomForNames({ width: 960, height: 43 })).toBe(false);
  });
});

describe('centerBaseline', () => {
  it('sits a little under the middle', () => {
    expect(centerBaseline(50, 100)).toBe(86);
  });
});

describe('placeCategoryNames', () => {
  it('writes the longest names that all fit', () => {
    expect(listNames(WEEKDAYS, 0, 960)[2]).toBe('Mercredi');
    expect(listNames(WEEKDAYS, 0, 320)[2]).toBe('Mer.');
    expect(listNames(WEEKDAYS, 0, 150)[2]).toBe('M');
  });

  it('skips days evenly once the shortest names do not fit', () => {
    expect(listNames(DAYS, 0, 960)).toHaveLength(31);
    expect(listNames(DAYS, 27, 340).slice(0, 4)).toEqual(['1', '3', '5', '7']);
    expect(listNames(DAYS, 27, 155).slice(0, 4)).toEqual(['1', '6', '11', '16']);
  });

  it('centres a name under its band, and keeps the last one inside', () => {
    const names = placeCategoryNames({
      categories: [
        { key: 'first', names: ['a'] },
        { key: 'last', names: ['a'] },
      ],
      left: 20,
      right: 60,
      baseline: 88,
      labelSize: 12,
    });
    expect(names).toEqual([
      { key: 'first', text: 'a', x: 30, y: 88, anchor: 'middle', tone: 'name' },
      { key: 'last', text: 'a', x: 50, y: 88, anchor: 'middle', tone: 'name' },
    ]);
  });

  it('keeps a name wider than its band inside the chart', () => {
    const [name] = placeCategoryNames({
      categories: [{ key: 'only', names: ['aaaa'] }],
      left: 80,
      right: 100,
      baseline: 88,
      labelSize: 12,
    });
    expect(name?.x).toBeCloseTo(86.08);
  });

  it('leaves blank a category without a name', () => {
    expect(listNames([{ key: 'gone', names: [] }, ...WEEKDAYS], 0, 960)[0]).toBe('');
  });

  it('writes nothing in a chart that leaves no line for the names', () => {
    const row = { categories: WEEKDAYS, left: 0, right: 960, labelSize: 12 };
    expect(placeCategoryNames({ ...row, baseline: null })).toEqual([]);
  });

  it('writes nothing without a category', () => {
    expect(listNames([], 0, 340)).toEqual([]);
  });

  it('keeps the only name of a category while its neighbours shorten theirs', () => {
    const uneven = [
      { key: 'long', names: ['aaaaaaaa', 'b'] },
      { key: 'only', names: ['c'] },
    ];
    expect(listNames(uneven, 0, 60)).toEqual(['b', 'c']);
  });

  it('keeps the long name that fits its band exactly', () => {
    const exact = [{ key: 'exact', names: ['aa', 'a'] }];
    expect(listNames(exact, 0, measureText('aa', 12) + 5)).toEqual(['aa']);
  });
});
