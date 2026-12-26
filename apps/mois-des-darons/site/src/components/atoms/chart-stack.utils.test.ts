import { describe, expect, it } from 'vitest';
import { buildSeries } from './chart-drawing.test-utils';
import { stackValues } from './chart-stack.utils';

const SERIES = [
  buildSeries([10, 0, null], '1'),
  buildSeries([0, 0, null], '2'),
  buildSeries([5, 0, null], '3'),
];

// @FollowsBlueprint test-pure-unit
describe('stackValues', () => {
  it('piles what counts, and skips what is empty', () => {
    expect(stackValues(SERIES, 0)).toEqual({
      segments: [
        { key: '1', color: '1', from: 0, to: 10 },
        { key: '3', color: '3', from: 10, to: 15 },
      ],
      total: 15,
      isCounted: true,
    });
  });

  it('tells a count of 0 from no count at all', () => {
    expect(stackValues(SERIES, 1)).toEqual({ segments: [], total: 0, isCounted: true });
    expect(stackValues(SERIES, 2)).toEqual({ segments: [], total: 0, isCounted: false });
  });

  it('counts a category as soon as one part of it is counted', () => {
    const series = [buildSeries([null], '1'), buildSeries([4], '2')];
    expect(stackValues(series, 0)).toMatchObject({ total: 4, isCounted: true });
  });
});
