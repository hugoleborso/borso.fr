import { describe, expect, it } from 'vitest';
import { buildCrossingPlot, DAYS, MEMBERS, TASKS } from './chart-drawing.test-utils';
import { measureText } from './chart-labels.utils';
import { planHeat } from './heat-plan.utils';

const DAY_AXIS = { categories: DAYS, isOrdered: true };
const TASK_AXIS = { categories: TASKS, isOrdered: false };
const PAIR = { categories: MEMBERS.slice(0, 2), isOrdered: false };
const ROWS = { categories: MEMBERS, isOrdered: false };

// @FollowsBlueprint test-pure-unit
describe('planHeat', () => {
  it('writes the names of the columns, the count and the key in a tile of 44 px, and none below', () => {
    const [bare, named] = [43, 44].map((height) =>
      planHeat(buildCrossingPlot({ size: { width: 335, height }, rows: ROWS })),
    );
    expect(bare?.plan).toMatchObject({ hasColumnNames: false, isRowRestWritten: false });
    expect(named?.plan).toMatchObject({ hasColumnNames: true, isRowRestWritten: true });
    expect(named?.heatKey).not.toBeNull();
  });

  it('packs the rows of a low tile, once it is wide enough for a key beside them', () => {
    const [narrow, wide] = [239, 240].map((width) =>
      planHeat(buildCrossingPlot({ size: { width, height: 110 }, rows: ROWS })),
    );
    expect([narrow?.plan.rows.shown, wide?.plan.rows.shown]).toEqual([4, 7]);
  });

  it('places the parts of low tiles', () => {
    const cases = [
      ['ordered rows', { width: 335, height: 54 }, ROWS, DAY_AXIS],
      ['every column shown', { width: 335, height: 54 }, PAIR, ROWS],
      ['columns left out, no line for their count', { width: 335, height: 33 }, TASK_AXIS, ROWS],
      ['a count wider than the names', { width: 200, height: 48 }, TASK_AXIS, PAIR],
      ['a count of rows wider than their names', { width: 335, height: 48 }, PAIR, ROWS],
      ['values in the cells, no key', { width: 335, height: 43 }, ROWS, PAIR],
      ['every row and some columns', { width: 335, height: 90 }, ROWS, PAIR],
      ['narrow, one label high', { width: 200, height: 63 }, ROWS, PAIR],
    ] as const;
    const described = cases.map(([name, size, columns, rows]) => {
      const { plan, heatKey } = planHeat(buildCrossingPlot({ size, columns, rows }));
      const [key] = heatKey?.swatches ?? [];
      return [
        name,
        `sides ${Math.round(plan.left)} ${Math.round(plan.right)}`,
        `rows ${plan.rows.names.map(({ text }) => text).join('/')}, ${plan.rows.hidden} hidden`,
        `columns ${plan.columns.names.length}, ${plan.columns.hidden} hidden`,
        plan.isValued ? 'valued' : `key ${Math.round(key?.x ?? 0)}`,
      ].join(' | ');
    });
    expect(described).toMatchInlineSnapshot(`
      [
        "ordered rows | sides 62 266 | rows 1 janvier/17 janvier, 0 hidden | columns 3, 5 hidden | key 274",
        "every column shown | sides 77 309 | rows Moustache/Grand Daron/Perceuse, 5 hidden | columns 2, 0 hidden | key 317",
        "columns left out, no line for their count | sides 77 302 | rows Moustache/Grand Daron, 6 hidden | columns 4, 5 hidden | key 310",
        "a count wider than the names | sides 63 131 | rows Mousta…/Grand D…, 0 hidden | columns 1, 8 hidden | key 139",
        "a count of rows wider than their names | sides 77 309 | rows Moustache/Grand Daron, 6 hidden | columns 2, 0 hidden | key 317",
        "values in the cells, no key | sides 77 335 | rows Moustache/Grand Daron, 0 hidden | columns 4, 4 hidden | valued",
        "every row and some columns | sides 77 266 | rows Moustache/Grand Daron, 0 hidden | columns 3, 5 hidden | valued",
        "narrow, one label high | sides 95 200 | rows Moustache, 1 hidden | columns 1, 7 hidden | key 11",
      ]
    `);
  });

  it('gives the count of the rows its whole width when their names are shorter', () => {
    const categories = MEMBERS.map(({ key }) => ({ key, names: ['Ali'] }));
    const { plan } = planHeat(
      buildCrossingPlot({
        size: { width: 335, height: 54 },
        rows: { categories, isOrdered: false },
      }),
    );
    expect(plan.isRowRestWritten).toBe(true);
    expect(plan.left).toBeCloseTo(measureText('et 5 autres', 12) + 6);
  });

  it('keeps the count of the rows clear of the cells and of the names of the columns', () => {
    const { plan, freeFrom } = planHeat(
      buildCrossingPlot({ size: { width: 335, height: 54 }, rows: ROWS }),
    );
    expect(plan.restBaseline).toBe(plan.namesBaseline);
    expect(freeFrom).toBe(plan.left);
    expect(plan.right).toBeLessThan(335);
  });
});
