import { describe, expect, it } from 'vitest';
import {
  buildSeries,
  CHART_SIZES,
  expectReadableTexts,
  LOW_SIZES,
  TASKS,
} from './chart-drawing.test-utils';
import { measureText, selectLabelSize } from './chart-labels.utils';
import { layoutNamedBars, type NamedBarsPlot } from './named-bars-drawing.utils';

const VALUES = [400, 288, 210, 210, 110, 80, 75, 56, 0];
const SHORT = ['Ali', 'Bob', 'Cid'].map((name) => ({ key: name, names: [name] }));
const FIVE = TASKS.slice(0, 5).map(({ key }, index) => ({ key, names: [`n${index}`] }));

function buildPlot(overrides: Partial<NamedBarsPlot> = {}): NamedBarsPlot {
  return {
    size: { width: 340, height: 90 },
    labelSize: 12,
    categories: SHORT,
    series: [buildSeries([100, 50, 0])],
    seriesByPosition: [],
    top: 100,
    writeValue: String,
    writeRest: (count) => `et ${count} autres`,
    ...overrides,
  };
}

// @FollowsBlueprint test-pure-unit
describe('layoutNamedBars', () => {
  it.each(CHART_SIZES)('shows or counts every name in $width x $height', (size) => {
    const labelSize = selectLabelSize(size);
    const plot = buildPlot({
      size,
      labelSize,
      categories: TASKS,
      series: [buildSeries(VALUES)],
      top: 400,
    });
    const { texts, bars } = layoutNamedBars(plot);
    expectReadableTexts(texts, size, labelSize);
    const named = texts.filter(({ key }) => key.startsWith('name'));
    const rest = texts.find(({ key }) => key === 'rest');
    expect(named.length + Number(/\d+/u.exec(rest?.text ?? '0')?.[0])).toBe(TASKS.length);
    expect(named.length).toBeGreaterThan(1);
    for (const { x, y, width, height } of bars) {
      expect(height).toBeGreaterThanOrEqual(6);
      expect(x + width).toBeLessThanOrEqual(size.width);
      expect(y + height).toBeLessThanOrEqual(size.height);
    }
  });

  it('puts short names beside their bars, and each value at the end of its own', () => {
    const { bars, texts } = layoutNamedBars(buildPlot());
    const [ali, bob] = bars;
    expect(bars).toHaveLength(2);
    expect(ali?.x).toBeCloseTo(measureText('Bob', 12) + 8);
    expect(ali?.x).toBe(bob?.x);
    expect(bob?.width).toBeCloseTo((ali?.width ?? 0) / 2);
    expect(ali?.height).toBe(26);
    expect(ali?.y).toBe(2);
    const values = texts.filter(({ tone }) => tone === 'value');
    expect(values.map(({ text }) => text)).toEqual(['100', '50', '0']);
    expect(values[0]?.x).toBeCloseTo((ali?.x ?? 0) + (ali?.width ?? 0) + 4);
    expect(values[2]?.x).toBeCloseTo((ali?.x ?? 0) + 4);
    expect(values[0]).toMatchObject({ key: 'value Ali', anchor: 'start' });
    expect(texts[0]).toMatchObject({ key: 'name Ali', x: 0, anchor: 'start', tone: 'name' });
    expect(values[0]?.y).toBeCloseTo(19.32);
  });

  it('puts a long name on its own line, with a bar as wide as the chart', () => {
    const categories = TASKS.slice(1, 3);
    const plot = buildPlot({
      size: { width: 200, height: 90 },
      categories,
      series: [buildSeries([100, 50])],
    });
    const { bars, texts } = layoutNamedBars(plot);
    expect(bars[0]).toMatchObject({ x: 0, y: 16, width: 200, height: 25 });
    expect(bars[1]).toMatchObject({ x: 0, y: 61, width: 100 });
    expect(texts.map(({ text }) => text)).toEqual([
      'Prendre rendez-vous chez…',
      '100',
      'Se coucher avant 23 h',
      '50',
    ]);
    expect(texts[1]).toMatchObject({ x: 200, y: 12, anchor: 'end' });
  });

  it('counts the rows that do not fit under the last one', () => {
    const { texts } = layoutNamedBars(
      buildPlot({ size: { width: 340, height: 54 }, categories: FIVE }),
    );
    expect(texts.map(({ text }) => text)).toEqual([
      'n0',
      '100',
      'n1',
      '50',
      'n2',
      '0',
      'et 2 autres',
    ]);
    expect(texts.at(-1)).toMatchObject({ x: 0, anchor: 'start', tone: 'name' });
    expect(texts.at(-1)?.y).toBe(52);
  });

  it('separates the parts of a bar, and never loses a small one', () => {
    const { bars } = layoutNamedBars(
      buildPlot({
        categories: SHORT.slice(0, 1),
        series: [buildSeries([50], '1'), buildSeries([0.1], '2'), buildSeries([49.9], '3')],
      }),
    );
    const [first, thin, last] = bars;
    expect(bars.map(({ key }) => key)).toEqual(['Ali 1', 'Ali 2', 'Ali 3']);
    expect(thin?.width).toBe(1);
    expect(thin?.x).toBeCloseTo((first?.x ?? 0) + (first?.width ?? 0) + 2);
    expect(last?.x).toBeCloseTo((thin?.x ?? 0) + 3);
  });

  it('names a category the slider has not reached, without a value', () => {
    const plot = buildPlot({ series: [buildSeries([null, 0, null])], top: 0 });
    expect(layoutNamedBars(plot).texts.map(({ text }) => text)).toEqual(['Ali', 'Bob', '0', 'Cid']);
  });

  it('survives a category without a name', () => {
    const plot = buildPlot({ categories: [{ key: 'gone', names: [] }] });
    expect(layoutNamedBars(plot).texts[0]?.text).toBe('');
  });

  it('shows as many rows as fit exactly', () => {
    const plot = buildPlot({ size: { width: 340, height: 80 }, categories: FIVE });
    const { texts } = layoutNamedBars(plot);
    expect(texts.filter(({ key }) => key.startsWith('name'))).toHaveLength(5);
  });

  it('chooses the place of the names from those it shows', () => {
    const categories = [...SHORT, ...TASKS.slice(1, 3)];
    const size = { width: 200, height: 66 };
    expect(layoutNamedBars(buildPlot({ size, categories })).bars[0]?.x).toBeGreaterThan(0);
  });

  it('keeps names beside while they take their exact share of the width', () => {
    const categories = SHORT.slice(0, 1);
    const size = { width: measureText('Ali', 12) / 0.46, height: 90 };
    expect(layoutNamedBars(buildPlot({ size, categories })).bars[0]?.x).toBeGreaterThan(0);
  });

  it.each(LOW_SIZES)('keeps names beside their bars in a low tile, $width x $height', (size) => {
    const plot = buildPlot({ size, categories: TASKS, series: [buildSeries(VALUES)], top: 400 });
    const { texts, bars } = layoutNamedBars(plot);
    expectReadableTexts(texts, size, 12);
    expect(bars.length).toBeGreaterThan(1);
    expect(bars[0]?.x).toBeGreaterThan(0);
  });

  it('gives the place of the count to a row in the lowest tiles', () => {
    const [lowest, low, named] = [10, 43, 44].map((height) =>
      layoutNamedBars(buildPlot({ size: { width: 340, height }, categories: FIVE })).texts.map(
        ({ key }) => key,
      ),
    );
    expect(low).not.toContain('rest');
    expect(named).toContain('rest');
    expect(lowest?.filter((key) => key.startsWith('name'))).toHaveLength(1);
  });

  it('shows the rows that hold something, and never moves the bars sideways for them', () => {
    const categories = ['Ali', 'Bob', 'Maximilien'].map((name) => ({ key: name, names: [name] }));
    const early = [buildSeries([10, 0, 0])];
    const late = [buildSeries([10, 0, 5])];
    const size = { width: 340, height: 32 };
    const layOut = (series: typeof early) =>
      layoutNamedBars(buildPlot({ size, categories, series, seriesByPosition: [early, late] }));
    const listNames = ({ texts }: ReturnType<typeof layOut>) =>
      texts.filter(({ tone }) => tone === 'name').map(({ text }) => text);
    expect(listNames(layOut(early))).toEqual(['Ali', 'Bob']);
    expect(listNames(layOut(late))).toEqual(['Ali', 'Maximilien']);
    expect(layOut(early).bars[0]?.x).toBe(layOut(late).bars[0]?.x);
  });

  it('packs its rows under 64 px only', () => {
    const [low, high] = [63, 64].map(
      (height) =>
        layoutNamedBars(
          buildPlot({ size: { width: 340, height }, categories: TASKS, seriesByPosition: [] }),
        ).texts.filter(({ key }) => key.startsWith('name')).length,
    );
    expect([low, high]).toEqual([3, 1]);
  });
});
