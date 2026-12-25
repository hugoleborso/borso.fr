import { describe, expect, it } from 'vitest';
import { buildCrossingPlot, MEMBERS } from './chart-drawing.test-utils';
import { bringFilledForward, listShownRows } from './shown-rows.utils';

// @FollowsBlueprint test-pure-unit
describe('listShownRows', () => {
  it('shows the first rows while each of them holds something', () => {
    expect(listShownRows([true, true, true, true], 2)).toEqual([0, 1]);
  });

  it('gives the lowest empty place to a row that holds something, and moves no other', () => {
    expect(listShownRows([false, true, false, false, true], 3)).toEqual([0, 1, 4]);
    expect(listShownRows([false, true, true, false, true], 3)).toEqual([4, 1, 2]);
  });

  it('brings in the first of those that wait, in their order', () => {
    expect(listShownRows([false, false, true, true, true], 2)).toEqual([2, 3]);
  });

  it('keeps empty rows where nothing waits', () => {
    expect(listShownRows([false, false, false], 2)).toEqual([0, 1]);
    expect(listShownRows([false], 3)).toEqual([0]);
  });
});

describe('bringFilledForward', () => {
  const plot = buildCrossingPlot({
    rows: { categories: MEMBERS.slice(0, 3), isOrdered: false },
    columns: { categories: MEMBERS.slice(3, 6), isOrdered: false },
    values: [
      [null, 0, 0],
      [0, 0, 0],
      [0, 0, 7],
    ],
  });
  const listKeys = ({ categories }: typeof plot.rows) => categories.map(({ key }) => key);

  it('puts first the rows and the columns that hold something, with their values', () => {
    const { rows, columns, values } = bringFilledForward(plot, { rows: 1, columns: 2 });
    expect(listKeys(rows)).toEqual(['Perceuse', 'Moustache', 'Grand Daron']);
    expect(listKeys(columns)).toEqual(['Pantoufle', 'Tondeuse', 'Barbecue']);
    expect(values).toEqual([
      [0, 7, 0],
      [null, 0, 0],
      [0, 0, 0],
    ]);
  });

  it('changes nothing where every row and column shows', () => {
    expect(bringFilledForward(plot, { rows: 3, columns: 3 })).toEqual(plot);
  });
});
