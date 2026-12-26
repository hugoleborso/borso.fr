import { describe, expect, it } from 'vitest';
import { CHART_SIZES } from './chart-drawing.test-utils';
import { measureText } from './chart-labels.utils';
import { type ChartShare, layoutShares } from './shares-drawing.utils';

const HALVES: readonly ChartShare[] = [
  { key: '1', color: '1', value: 30 },
  { key: '2', color: '2', value: 0 },
  { key: '3', color: '3', value: 30 },
];

const THIRDS: readonly ChartShare[] = [
  { key: '1', color: '1', value: 1 },
  { key: '2', color: '2', value: 3 },
];

function listNumbers(path: string): readonly number[] {
  return (path.match(/-?[\d.]+(?:e-?\d+)?/gu) ?? []).map((found) => Math.round(Number(found)));
}

// @FollowsBlueprint test-pure-unit
describe('layoutShares', () => {
  it('turns clockwise from the top, and skips an empty part', () => {
    const { shares, middle } = layoutShares(HALVES, { width: 200, height: 100 }, '60');
    expect(middle).toEqual({ x: 100, y: 50 });
    expect(shares.map(({ key, color }) => [key, color])).toEqual([
      ['1', '1'],
      ['3', '3'],
    ]);
    const [right, left] = shares.map(({ path }) => listNumbers(path));
    expect(right).toEqual([100, 0, 50, 50, 0, 0, 1, 100, 100, 100, 79, 29, 29, 0, 0, 0, 100, 21]);
    expect(left?.slice(0, 2)).toEqual([100, 100]);
  });

  it('draws a quarter on the right of the top', () => {
    const [quarter, rest] = layoutShares(THIRDS, { width: 200, height: 200 }, '4').shares;
    expect(quarter?.path).toMatch(/^M[^A-Z]+A[^A-Z]+L[^A-Z]+A[^A-Z]+Z$/u);
    expect(listNumbers(quarter?.path ?? '').slice(0, 9)).toEqual([
      100, 0, 100, 100, 0, 0, 1, 200, 100,
    ]);
    expect(listNumbers(rest?.path ?? '').slice(0, 2)).toEqual([200, 100]);
  });

  it('takes the long way round for more than half, and closes a whole', () => {
    const [whole] = layoutShares(HALVES.slice(0, 1), { width: 100, height: 100 }, '30').shares;
    const numbers = listNumbers(whole?.path ?? '');
    expect(numbers.slice(0, 9)).toEqual([50, 0, 50, 50, 0, 1, 1, 50, 0]);
    expect(whole?.path).not.toContain('NaN');
  });

  it.each(CHART_SIZES)('writes the total inside the hole in $width x $height', (size) => {
    const { totalSize } = layoutShares(HALVES, size, '12 345');
    const hole = Math.min(size.width, size.height) * 0.58;
    expect(measureText('12 345', totalSize ?? 0)).toBeLessThanOrEqual(hole * 0.85);
    expect(totalSize === null).toBe(measureText('12 345', 12) > hole * 0.85);
  });

  it('writes no total under 12 px, and none larger than the hole is high', () => {
    expect(layoutShares(HALVES, { width: 60, height: 60 }, '1 563').totalSize).toBeNull();
    expect(layoutShares(HALVES, { width: 69, height: 69 }, '6').totalSize).toBe(12);
    expect(layoutShares(HALVES, { width: 200, height: 200 }, '6').totalSize).toBe(35);
  });
});
