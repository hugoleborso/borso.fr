import { describe, expect, it } from 'vitest';
import {
  buildSeries,
  CHART_SIZES,
  DAYS,
  expectReadableTexts,
  WEEKDAYS,
} from './chart-drawing.test-utils';
import { selectLabelSize } from './chart-labels.utils';
import { layoutLines } from './lines-drawing.utils';

// @FollowsBlueprint test-pure-unit
describe('layoutLines', () => {
  it.each(CHART_SIZES)('keeps every label readable in $width x $height', (size) => {
    const labelSize = selectLabelSize(size);
    for (const categories of [WEEKDAYS, DAYS]) {
      const { texts } = layoutLines({
        size,
        labelSize,
        categories,
        series: [buildSeries(categories.map((_, index) => index * 50))],
        top: 1500,
        writeValue: String,
      });
      expectReadableTexts(texts, size, labelSize);
      expect(texts.length).toBeGreaterThan(4);
    }
  });

  it('joins the middle of each band, and ends where the slider stops', () => {
    const { lines, left, baseline, ticks, texts } = layoutLines({
      size: { width: 100, height: 90 },
      labelSize: 12,
      categories: WEEKDAYS.slice(0, 2),
      series: [
        buildSeries([0, 1], '1'),
        buildSeries([1, null], '2'),
        buildSeries([null, null], '3'),
      ],
      top: 1,
      writeValue: () => '',
    });
    expect([left, baseline]).toEqual([6, 72]);
    expect(ticks).toEqual([{ value: 1, y: 6 }]);
    expect(lines).toEqual([
      { key: '1', color: '1', points: '29.5,72 76.5,6', end: { x: 76.5, y: 6 } },
      { key: '2', color: '2', points: '29.5,6', end: { x: 29.5, y: 6 } },
    ]);
    expect(texts.map(({ key }) => key)).toEqual(['tick 1', 'Lundi', 'Mardi']);
    expect(texts.at(-1)?.y).toBe(88);
  });
});
