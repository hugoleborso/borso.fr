import { describe, expect, it } from 'vitest';
import {
  buildCrossingPlot,
  CHART_SIZES,
  DAYS,
  describeNumbers,
  describeTexts,
  expectReadableTexts,
  LOW_SIZES,
  MEMBERS,
  TASKS,
  WEEKDAYS,
} from './chart-drawing.test-utils';
import { measureText, selectLabelSize } from './chart-labels.utils';
import { layoutHeat } from './heat-drawing.utils';
import { placeHeatKey } from './heat-key.utils';

const MEMBER_AXIS = { categories: MEMBERS, isOrdered: false };
const TASK_AXIS = { categories: TASKS, isOrdered: false };
const DAY_AXIS = { categories: DAYS, isOrdered: true };
const WEEKDAY_AXIS = { categories: WEEKDAYS, isOrdered: true };
const AXES = [MEMBER_AXIS, TASK_AXIS, DAY_AXIS, WEEKDAY_AXIS];

function describeLayout(plot: Parameters<typeof layoutHeat>[0]) {
  const { cells, texts, ticks, heatKey } = layoutHeat(plot);
  return {
    cells: cells.map((cell) => describeNumbers({ ...cell })),
    texts: describeTexts(texts),
    ticks: ticks.map((tick) => describeNumbers({ ...tick })),
    key: heatKey === null ? null : describeTexts(heatKey.texts),
  };
}

const buildNameless = (key: string) => ({ key, names: [''] });

const countValues = (width: number, height: number) => {
  const plot = buildCrossingPlot({
    size: { width, height },
    columns: { categories: [buildNameless('a'), buildNameless('b')], isOrdered: true },
    rows: { categories: [buildNameless('c'), buildNameless('d')], isOrdered: true },
    values: [
      [1, 1],
      [1, 1],
    ],
    writeValue: () => '',
  });
  return layoutHeat(plot).texts.filter(({ key }) => key.startsWith('value')).length;
};

// @FollowsBlueprint test-pure-unit
describe('layoutHeat', () => {
  it.each(CHART_SIZES)('keeps every label readable in $width x $height', (size) => {
    const labelSize = selectLabelSize(size);
    for (const columns of AXES) {
      for (const rows of AXES.filter((axis) => axis !== columns)) {
        const plot = buildCrossingPlot({ size, labelSize, columns, rows });
        const { cells, texts, heatKey } = layoutHeat(plot);
        expectReadableTexts([...texts, ...(heatKey?.texts ?? [])], size, labelSize);
        for (const { x, y, width, height } of cells) {
          expect(Math.min(width, height)).toBeGreaterThan(1);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(x + width).toBeLessThanOrEqual(size.width);
          expect(y + height).toBeLessThanOrEqual(size.height);
        }
      }
    }
  });

  it('writes each value in its cell where all fit, and needs no key', () => {
    const plot = buildCrossingPlot({ size: { width: 340, height: 90 } });
    expect(describeLayout(plot)).toMatchInlineSnapshot(`
      {
        "cells": [
          "0 0 none 77.2 0 35.5 33.5",
          "0 1 faint 114.7 0 35.5 33.5",
          "0 2 faint 152.3 0 35.5 33.5",
          "0 3 light 189.8 0 35.5 33.5",
          "0 4 light 227.4 0 35.5 33.5",
          "0 5 medium 264.9 0 35.5 33.5",
          "0 6 medium 302.5 0 35.5 33.5",
          "1 0 none 77.2 35.5 35.5 33.5",
          "1 1 faint 114.7 35.5 35.5 33.5",
          "1 2 light 152.3 35.5 35.5 33.5",
          "1 3 medium 189.8 35.5 35.5 33.5",
          "1 4 strong 227.4 35.5 35.5 33.5",
          "1 5 darkest 264.9 35.5 35.5 33.5",
          "1 6 darkest 302.5 35.5 35.5 33.5",
        ],
        "key": null,
        "texts": [
          "value 0 1 | 1 | 132.5,21.1 middle value",
          "value 0 2 | 2 | 170,21.1 middle value",
          "value 0 3 | 3 | 207.6,21.1 middle value",
          "value 0 4 | 4 | 245.1,21.1 middle value",
          "value 0 5 | 5 | 282.7,21.1 middle value",
          "value 0 6 | 6 | 320.2,21.1 middle value",
          "value 1 1 | 2 | 132.5,56.6 middle value",
          "value 1 2 | 4 | 170,56.6 middle value",
          "value 1 3 | 6 | 207.6,56.6 middle value",
          "value 1 4 | 8 | 245.1,56.6 middle on-dark",
          "value 1 5 | 10 | 282.7,56.6 middle on-dark",
          "value 1 6 | 12 | 320.2,56.6 middle on-dark",
          "row Moustache | Moustache | 71.2,22.1 end name",
          "row Grand Daron | Grand Daron | 71.2,57.6 end name",
          "column Lundi | Lun. | 95.9,86 middle name",
          "column Mardi | Mar. | 133.5,86 middle name",
          "column Mercredi | Mer. | 171,86 middle name",
          "column Jeudi | Jeu. | 208.6,86 middle name",
          "column Vendredi | Ven. | 246.1,86 middle name",
          "column Samedi | Sam. | 283.7,86 middle name",
          "column Dimanche | Dim. | 321.2,86 middle name",
        ],
        "ticks": [],
      }
    `);
  });

  it('gives a key to cells too small for their value, and names in two lines', () => {
    const plot = buildCrossingPlot({
      size: { width: 260, height: 150 },
      columns: { categories: MEMBERS.slice(0, 5), isOrdered: false },
      rows: { categories: WEEKDAYS.slice(0, 2), isOrdered: true },
      writeValue: (value) => `${value} 000`,
    });
    expect(describeLayout(plot)).toMatchInlineSnapshot(`
      {
        "cells": [
          "0 0 none 39 0 42.2 55.5",
          "0 1 faint 83.2 0 42.2 55.5",
          "0 2 light 127.4 0 42.2 55.5",
          "0 3 light 171.6 0 42.2 55.5",
          "0 4 medium 215.8 0 42.2 55.5",
          "1 0 none 39 57.5 42.2 55.5",
          "1 1 light 83.2 57.5 42.2 55.5",
          "1 2 medium 127.4 57.5 42.2 55.5",
          "1 3 strong 171.6 57.5 42.2 55.5",
          "1 4 darkest 215.8 57.5 42.2 55.5",
        ],
        "key": null,
        "texts": [
          "value 0 1 | 1 000 | 104.3,32.1 middle value",
          "value 0 2 | 2 000 | 148.5,32.1 middle value",
          "value 0 3 | 3 000 | 192.7,32.1 middle value",
          "value 0 4 | 4 000 | 236.9,32.1 middle value",
          "value 1 1 | 2 000 | 104.3,89.6 middle value",
          "value 1 2 | 4 000 | 148.5,89.6 middle value",
          "value 1 3 | 6 000 | 192.7,89.6 middle on-dark",
          "value 1 4 | 8 000 | 236.9,89.6 middle on-dark",
          "row Lundi | Lundi | 33,33.1 end name",
          "row Mardi | Mardi | 33,90.6 end name",
          "column Moustache | Moustache | 61.1,130 middle name",
          "column Perceuse | Perceuse | 149.5,130 middle name",
          "column Barbecue | Barbecue | 232.6,130 middle name",
          "column Grand Daron | Grand Da… | 105.3,146 middle name",
          "column Pantoufle | Pantoufle | 193.7,146 middle name",
        ],
        "ticks": [
          "Grand Daron 105.3 115 134",
          "Pantoufle 193.7 115 134",
        ],
      }
    `);
  });

  it('counts the rows and the columns it leaves out', () => {
    const plot = buildCrossingPlot({
      size: { width: 155, height: 90 },
      columns: TASK_AXIS,
      rows: MEMBER_AXIS,
    });
    expect(describeLayout(plot)).toMatchInlineSnapshot(`
      {
        "cells": [
          "0 0 faint 51.4 0 101.6 17.5",
          "1 0 faint 51.4 19.5 101.6 17.5",
        ],
        "key": null,
        "texts": [
          "value 0 0 | 1 | 102.2,13.1 middle value",
          "value 1 0 | 2 | 102.2,32.6 middle value",
          "row Moustache | Mous… | 45.4,14.1 end name",
          "row Grand Daron | Grand… | 45.4,33.6 end name",
          "rest of rows | et 6 autres | 0,51 start name",
          "column Prendre rendez-vous chez le dentiste | Prendre rende… | 103.2,70 middle name",
          "rest of columns | et 8 autres | 155,86 end name",
        ],
        "ticks": [],
      }
    `);
  });

  it.each(LOW_SIZES.slice(0, 3))(
    'keeps every label readable in a low tile, $width x $height',
    (size) => {
      for (const columns of AXES) {
        for (const rows of AXES.filter((axis) => axis !== columns)) {
          const { cells, texts, heatKey } = layoutHeat(
            buildCrossingPlot({ size, labelSize: 12, columns, rows }),
          );
          expectReadableTexts([...texts, ...(heatKey?.texts ?? [])], size, 12);
          expect(new Set(cells.map(({ y }) => y)).size).toBeGreaterThan(1);
        }
      }
    },
  );

  it.each([
    { width: 237, height: 22 },
    { width: 237, height: 34 },
    { width: 215, height: 46 },
    { width: 237, height: 58 },
  ])('draws every cell of a tile narrow and low at once, $width x $height', (size) => {
    for (const columns of AXES) {
      for (const rows of AXES.filter((axis) => axis !== columns)) {
        const { cells, texts, heatKey } = layoutHeat(
          buildCrossingPlot({ size, labelSize: 12, columns, rows }),
        );
        expect(Math.min(...cells.flatMap(({ width, height }) => [width, height]))).toBeGreaterThan(
          0,
        );
        expectReadableTexts([...texts, ...(heatKey?.texts ?? [])], size, 12);
      }
    }
  });

  it('keeps the last name over the edge of the lowest tile, and draws no tick there', () => {
    const { texts, ticks } = layoutHeat(buildCrossingPlot({ size: { width: 240, height: 14 } }));
    expect(ticks).toEqual([]);
    expect(Math.max(...texts.map(({ y }) => y))).toBeLessThanOrEqual(11);
  });

  it('packs the rows of a low tile, with the count under their names and an upright key', () => {
    const size = { width: 335, height: 54 };
    const plot = buildCrossingPlot({ size, rows: MEMBER_AXIS });
    const { cells, texts, heatKey } = layoutHeat(plot);
    expect(new Set(cells.map(({ y }) => y)).size).toBe(3);
    expect(texts.find(({ key }) => key === 'rest of rows')).toMatchObject({
      text: 'et 5 autres',
      x: 0,
      y: 51,
    });
    expect(heatKey?.swatches[0]?.x).toBeGreaterThan(Math.max(...cells.map(({ x }) => x)));
    expect(texts.some(({ key }) => key === 'column Lundi')).toBe(true);
  });

  it('gives up the names of the columns and the count before a second row', () => {
    const [low, named] = [43, 44].map((height) =>
      layoutHeat(buildCrossingPlot({ size: { width: 335, height }, rows: MEMBER_AXIS })).texts.map(
        ({ key }) => key,
      ),
    );
    expect(low).toEqual(['row Moustache', 'row Grand Daron', 'row Perceuse']);
    expect(named).toContain('rest of rows');
    expect(named).toContain('column Lundi');
  });

  it('shows the row its slider stands on, in the lowest place', () => {
    const size = { width: 335, height: 54 };
    const values = MEMBERS.map((_, row) => WEEKDAYS.map(() => (row === 7 ? 5 : null)));
    const { cells, texts } = layoutHeat(
      buildCrossingPlot({ size, rows: MEMBER_AXIS, values, top: 5 }),
    );
    expect(cells).toHaveLength(7);
    expect(texts.filter(({ key }) => key.startsWith('row')).map(({ text }) => text)).toEqual([
      'Moustache',
      'Grand Daron',
      'Bricole',
    ]);
  });

  it('writes the values of a very low tile where they fit, without a key', () => {
    const size = { width: 335, height: 40 };
    const { texts, heatKey } = layoutHeat(buildCrossingPlot({ size }));
    expect(texts.filter(({ key }) => key.startsWith('value'))).toHaveLength(12);
    expect(heatKey).toBeNull();
  });

  it('starts the first name where the cells start, beside the colour key', () => {
    const plot = buildCrossingPlot({
      size: { width: 420, height: 150 },
      columns: MEMBER_AXIS,
      writeValue: (value) => `${value} 000 000`,
    });
    const { texts, cells } = layoutHeat(plot);
    const first = texts.find(({ key }) => key === 'column Moustache');
    expect(first?.x).toBeCloseTo((cells[0]?.x ?? 0) + measureText(first?.text ?? '', 12) * 0.5);
  });

  it('writes a value that fills its cell exactly, and none in a cell a little smaller', () => {
    expect(countValues(18, 55)).toBe(4);
    expect(countValues(17, 55)).toBe(0);
    expect(countValues(18, 53)).toBe(0);
  });

  it('gives up the key only where the count of columns left out needs its room', () => {
    const rest = 'et le reste';
    const plot = buildCrossingPlot({
      columns: TASK_AXIS,
      rows: DAY_AXIS,
      writeRest: () => rest,
    });
    const width = placeHeatKey(plot, 0).width + measureText(rest, 12) + 6;
    const hasKey = (overrides: Partial<typeof plot>) =>
      layoutHeat({ ...plot, ...overrides }).heatKey !== null;
    expect(hasKey({ size: { width, height: 150 } })).toBe(true);
    expect(hasKey({ size: { width: width - 1, height: 150 } })).toBe(false);
    const columns = { categories: TASKS.slice(0, 1), isOrdered: false };
    expect(hasKey({ size: { width: width - 1, height: 150 }, columns })).toBe(true);
  });

  it('leaves blank what a slider has not reached, and writes no 0', () => {
    const plot = buildCrossingPlot({
      size: { width: 200, height: 90 },
      columns: { categories: WEEKDAYS.slice(0, 3), isOrdered: true },
      values: [
        [0, 2, null],
        [1, null, null],
      ],
      top: 2,
    });
    const { cells, texts } = layoutHeat(plot);
    expect(cells.map(({ key, heatStep }) => [key, heatStep])).toEqual([
      ['0 0', 'none'],
      ['0 1', 'darkest'],
      ['1 0', 'medium'],
    ]);
    expect(texts.filter(({ key }) => key.startsWith('value')).map(({ text }) => text)).toEqual([
      '2',
      '1',
    ]);
  });

  it('keeps the name of a thin first row inside the chart', () => {
    const plot = buildCrossingPlot({
      size: { width: 340, height: 90 },
      columns: WEEKDAY_AXIS,
      rows: DAY_AXIS,
    });
    const { texts, cells } = layoutHeat(plot);
    expect(texts[0]?.y).toBeCloseTo(9.6);
    expect(cells[0]?.height).toBeCloseTo((75 / 31) * 0.8);
  });
});
