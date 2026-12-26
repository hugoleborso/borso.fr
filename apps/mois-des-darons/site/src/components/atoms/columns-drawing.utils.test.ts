import { describe, expect, it } from 'vitest';
import {
  buildSeries,
  CHART_SIZES,
  DAYS,
  expectReadableTexts,
  WEEKDAYS,
} from './chart-drawing.test-utils';
import { measureText, selectLabelSize } from './chart-labels.utils';
import { layoutColumns } from './columns-drawing.utils';

const WEEK = [161, 201, 225, 241, 257, 259, 0];
const MONTH = DAYS.map((_, index) => index * 9);

// @FollowsBlueprint test-pure-unit
describe('layoutColumns', () => {
  it.each(CHART_SIZES)('keeps every label readable in $width x $height', (size) => {
    const labelSize = selectLabelSize(size);
    for (const [categories, values] of [
      [WEEKDAYS, WEEK],
      [DAYS, MONTH],
    ] as const) {
      const { texts } = layoutColumns({
        size,
        labelSize,
        categories,
        series: [buildSeries(values)],
        top: Math.max(...values),
        writeValue: String,
      });
      expectReadableTexts(texts, size, labelSize);
      expect(texts.length).toBeGreaterThan(categories.length === 7 ? 6 : 4);
    }
  });

  it('writes the value of each column where it has room, in place of the axis', () => {
    const { left, ticks, texts, bars } = layoutColumns({
      size: { width: 350, height: 90 },
      labelSize: 12,
      categories: WEEKDAYS,
      series: [buildSeries(WEEK)],
      top: 259,
      writeValue: String,
    });
    expect([left, ticks]).toEqual([0, []]);
    const values = texts.filter(({ tone }) => tone === 'value');
    expect(values.map(({ text }) => text)).toEqual(WEEK.map(String));
    expect(values.at(-1)).toMatchObject({ x: 325, y: 68, anchor: 'middle' });
    expect(values.at(5)).toMatchObject({ x: 275, y: 12 });
    expect(bars).toHaveLength(6);
    expect(bars[5]).toMatchObject({ x: 257, y: 16, width: 36, height: 56 });
  });

  it('keeps the axis where the values have no room', () => {
    const { ticks, texts, bars, left } = layoutColumns({
      size: { width: 340, height: 90 },
      labelSize: 12,
      categories: DAYS,
      series: [buildSeries(MONTH)],
      top: 270,
      writeValue: String,
    });
    expect(ticks.map(({ value }) => value)).toEqual([100, 200]);
    expect(texts.filter(({ tone }) => tone === 'value')).toEqual([]);
    expect(bars[0]?.width).toBeCloseTo(((340 - left) / 31) * 0.75);
  });

  it('separates the parts of a column, and never loses a small one', () => {
    const { bars, baseline } = layoutColumns({
      size: { width: 100, height: 90 },
      labelSize: 12,
      categories: [{ key: 'one', names: ['one'] }],
      series: [buildSeries([50], '1'), buildSeries([1], '2'), buildSeries([49], '3')],
      top: 100,
      writeValue: String,
    });
    expect(baseline).toBe(72);
    expect(bars.map(({ key, color }) => [key, color])).toEqual([
      ['one 1', '1'],
      ['one 2', '2'],
      ['one 3', '3'],
    ]);
    const [low, thin, high] = bars;
    expect(low).toMatchObject({ x: 32, y: 44, height: 28 });
    expect(thin).toMatchObject({ y: 41, height: 1 });
    expect(high?.y).toBeCloseTo(16);
    expect((high?.y ?? 0) + (high?.height ?? 0)).toBeCloseTo(41.44);
  });

  it('writes nothing over a category the slider has not reached', () => {
    const { texts } = layoutColumns({
      size: { width: 200, height: 90 },
      labelSize: 12,
      categories: WEEKDAYS.slice(0, 2),
      series: [buildSeries([0, null])],
      top: 0,
      writeValue: String,
    });
    expect(texts.map(({ key }) => key)).toEqual(['cap Lundi', 'Lundi', 'Mardi']);
  });

  it('writes the values as soon as they fit their columns exactly', () => {
    const { texts } = layoutColumns({
      size: { width: measureText('8', 12) + 12, height: 90 },
      labelSize: 12,
      categories: WEEKDAYS.slice(0, 1),
      series: [buildSeries([8])],
      top: 8,
      writeValue: String,
    });
    expect(texts.map(({ text }) => text)).toContain('8');
    expect(texts[0]?.tone).toBe('value');
  });

  it('draws the columns alone, over the whole height, in the lowest tiles', () => {
    const { texts, bars, ticks, baseline } = layoutColumns({
      size: { width: 340, height: 32 },
      labelSize: 12,
      categories: WEEKDAYS,
      series: [buildSeries(WEEK)],
      top: 259,
      writeValue: String,
    });
    expect([texts, ticks, baseline]).toEqual([[], [], 31]);
    expect(bars[5]).toMatchObject({ y: 1, height: 30 });
  });
});
