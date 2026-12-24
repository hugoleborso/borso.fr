import { describe, expect, it } from 'vitest';
import { placeBaselines, placeValueAxis, selectRoundScale } from './chart-scale.utils';

// @FollowsBlueprint test-pure-unit
describe('selectRoundScale', () => {
  it.each([
    [259, 90, [100, 200]],
    [259, 45, [200]],
    [259, 10, [200]],
    [23, 30, [20]],
    [49, 30, [40]],
    [49, 45, [20, 40]],
    [400, 90, [100, 200, 300, 400]],
    [14, 90, [5, 10]],
    [3, 90, [1, 2, 3]],
    [1.5, 90, [1]],
  ])('ends at %d in %d px, with the round steps under it', (highest, height, ticks) => {
    expect(selectRoundScale(highest, height)).toEqual({ top: highest, ticks });
  });

  it.each([0, 0.4])('reaches 1 over a highest value of %d', (highest) => {
    expect(selectRoundScale(highest, 90)).toEqual({ top: 1, ticks: [1] });
  });
});

describe('placeBaselines', () => {
  it('leaves a line under the plot for the names', () => {
    expect(placeBaselines(90, 12)).toEqual({ baseline: 72, namesBaseline: 88 });
  });
});

describe('placeValueAxis', () => {
  it('leaves room on the left for the widest number, and none for 0', () => {
    const axis = placeValueAxis({
      size: { width: 340, height: 90 },
      top: 300,
      labelSize: 12,
      writeValue: String,
    });
    expect(axis.baseline).toBe(72);
    expect(axis.namesBaseline).toBe(88);
    expect(axis.left).toBeCloseTo(26.88);
    expect(axis.ticks).toEqual([
      { value: 100, y: 50 },
      { value: 200, y: 28 },
      { value: 300, y: 6 },
    ]);
    expect(axis.placeValue(0)).toBe(72);
    expect(axis.placeValue(150)).toBe(39);
    const [lowest] = axis.tickTexts;
    expect(lowest).toMatchObject({ key: 'tick 100', text: '100', anchor: 'end', tone: 'name' });
    expect(lowest?.x).toBeCloseTo(20.88);
    expect(lowest?.y).toBeCloseTo(54.32);
  });

  it('spaces the numbers by the height left to the plot alone', () => {
    const { ticks } = placeValueAxis({
      size: { width: 340, height: 60 },
      top: 200,
      labelSize: 12,
      writeValue: String,
    });
    expect(ticks.map(({ value }) => value)).toEqual([200]);
  });
});
