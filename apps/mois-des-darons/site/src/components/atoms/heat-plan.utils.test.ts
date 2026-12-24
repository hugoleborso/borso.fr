import { describe, expect, it } from 'vitest';
import { buildCrossingPlot, MEMBERS } from './chart-drawing.test-utils';
import { planHeat } from './heat-plan.utils';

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

  it('keeps the count of the rows clear of the cells and of the names of the columns', () => {
    const { plan, freeFrom } = planHeat(
      buildCrossingPlot({ size: { width: 335, height: 54 }, rows: ROWS }),
    );
    expect(plan.restBaseline).toBe(plan.namesBaseline);
    expect(freeFrom).toBe(plan.left);
    expect(plan.right).toBeLessThan(335);
  });
});
