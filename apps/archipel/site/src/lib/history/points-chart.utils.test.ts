import { describe, expect, it } from 'vitest';
import { drawPolyline, placeHeight, readChartScale } from './points-chart.utils';

// @FollowsBlueprint test-pure-unit
describe('the points-over-time chart geometry', () => {
  it('scales to the highest value, the floor or one', () => {
    expect(
      readChartScale(
        [
          [0, 2, 5],
          [0, 3],
        ],
        4,
      ),
    ).toStrictEqual({ highest: 5, stepCount: 2 });
    expect(readChartScale([[0, 2]], 10)).toStrictEqual({ highest: 10, stepCount: 1 });
    expect(readChartScale([], 0)).toStrictEqual({ highest: 1, stepCount: 1 });
  });

  it('puts zero at the bottom and the highest value at the top', () => {
    const scale = { highest: 10, stepCount: 2 };
    expect(placeHeight(0, scale)).toBe(134);
    expect(placeHeight(10, scale)).toBe(6);
  });

  it('spreads the points across the plot width', () => {
    expect(drawPolyline([0, 5, 10], { highest: 10, stepCount: 2 })).toBe(
      '6.0,134.0 150.0,70.0 294.0,6.0',
    );
  });
});
