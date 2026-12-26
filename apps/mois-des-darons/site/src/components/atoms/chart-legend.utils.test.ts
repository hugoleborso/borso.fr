import { describe, expect, it } from 'vitest';
import { SERIES_COLORS } from '../../lib/series-color.types';
import { measureText } from './chart-labels.utils';
import { CHART_SIZES, TASKS } from './chart-drawing.test-utils';
import {
  hasLegend,
  layoutLegend,
  type LegendEntry,
  type LegendRequest,
} from './chart-legend.utils';

const writeRest = (count: number) => `et ${count} autres`;
const TASK_ENTRIES: readonly LegendEntry[] = SERIES_COLORS.map((color, index) => ({
  key: color,
  color,
  name: TASKS[index]?.names[0] ?? '',
  value: '400',
  nameCount: index === 7 ? 5 : 1,
}));
const PAIR: readonly LegendEntry[] = [
  { key: '1', color: '1', name: 'Avec photo', value: '21 %', nameCount: 1 },
  { key: '2', color: '2', name: 'Sans photo', value: '79 %', nameCount: 1 },
];

function layOut(
  size: { width: number; height: number },
  entries: readonly LegendEntry[],
  shape: LegendRequest['shape'] = 'wide',
  entriesByPosition: LegendRequest['entriesByPosition'] = [],
) {
  return layoutLegend(size, { entries, entriesByPosition, shape, writeRest }, 12);
}

// @FollowsBlueprint test-pure-unit
describe('layoutLegend', () => {
  it.each(CHART_SIZES)('shows or counts every name in $width x $height', (size) => {
    for (const shape of ['wide', 'round'] as const) {
      const { shown, restCount, plot, legend, rows, columns, lineHeight, placement } = layOut(
        size,
        TASK_ENTRIES,
        shape,
      );
      const named = shown.reduce((count, { nameCount }) => count + nameCount, 0);
      expect(named + restCount).toBe(12);
      expect(shown.length + Number(restCount > 0)).toBeLessThanOrEqual(rows * columns);
      expect(rows * lineHeight).toBeLessThanOrEqual(legend.height);
      const [across, along] =
        placement === 'beside'
          ? [plot.width + legend.width, plot.height]
          : [plot.width, plot.height + legend.height];
      expect(across).toBeLessThanOrEqual(size.width);
      expect(along).toBeLessThanOrEqual(size.height);
      expect(Math.min(plot.width, plot.height)).toBeGreaterThan(40);
    }
  });

  it('leaves the whole room to a chart without a legend', () => {
    const size = { width: 340, height: 90 };
    expect(layOut(size, [])).toEqual({
      placement: 'beside',
      plot: size,
      legend: { width: 0, height: 0 },
      columns: 0,
      rows: 0,
      lineHeight: 0,
      shown: [],
      restCount: 0,
    });
  });

  it('says whether a chart has one', () => {
    const size = { width: 340, height: 90 };
    expect([[], PAIR].map((entries) => hasLegend(layOut(size, entries)))).toEqual([false, true]);
  });

  it('goes from a low chart as soon as one position would lose a name', () => {
    const size = { width: 340, height: 20 };
    const none = PAIR.map((entry) => ({ ...entry, nameCount: 0 }));
    expect(hasLegend(layOut(size, none, 'wide', [PAIR]))).toBe(false);
  });

  it('stays beside a low and very wide chart, in columns', () => {
    const legend = layOut({ width: 960, height: 40 }, [...PAIR, ...PAIR]);
    expect(legend).toMatchObject({ placement: 'beside', columns: 2, rows: 2, restCount: 0 });
  });

  it('sits beside a wide chart and under a high one', () => {
    const beside = layOut({ width: 340, height: 90 }, PAIR);
    expect(beside).toMatchObject({ placement: 'beside', columns: 1, rows: 2, lineHeight: 17 });
    expect(beside.plot.width + beside.legend.width).toBeCloseTo(330);
    const under = layOut({ width: 340, height: 210 }, PAIR);
    expect(under).toMatchObject({
      placement: 'under',
      columns: 2,
      rows: 1,
      legend: { width: 340, height: 17 },
      plot: { width: 340, height: 183 },
    });
  });

  it('gives a round chart its legend beside it sooner', () => {
    const size = { width: 340, height: 210 };
    expect(layOut(size, PAIR, 'round').placement).toBe('beside');
    expect(layOut({ width: 260, height: 210 }, PAIR, 'round').placement).toBe('under');
  });

  it('cuts names in two columns rather than losing them under a chart', () => {
    const { columns, rows, shown, restCount } = layOut({ width: 340, height: 210 }, TASK_ENTRIES);
    expect([columns, rows, shown.length, restCount]).toEqual([2, 4, 8, 0]);
    expect(shown[0]?.value).toBe('400');
  });

  it('drops the values before the names in a small cell', () => {
    const small = layOut({ width: 135, height: 66 }, PAIR, 'round');
    expect(small.shown.map(({ name, value }) => [name, value])).toEqual([
      ['Avec photo', null],
      ['Sans photo', null],
    ]);
    const wide = layOut({ width: 340, height: 90 }, PAIR, 'round');
    expect(wide.shown.map(({ value }) => value)).toEqual(['21 %', '79 %']);
  });

  it('keeps the legend wide enough to count what it hides', () => {
    const shortNamed = TASK_ENTRIES.map((entry) => ({ ...entry, name: 'Ali', value: null }));
    const { legend, shown, restCount } = layOut({ width: 340, height: 50 }, shortNamed);
    expect([shown.length, restCount]).toEqual([1, 11]);
    expect(legend.width).toBeGreaterThan(60);
  });

  it('spreads short names over several columns beside a wide chart', () => {
    const shortNamed = TASK_ENTRIES.map((entry) => ({ ...entry, name: 'Ali', value: null }));
    const { columns, rows, restCount } = layOut({ width: 960, height: 90 }, shortNamed);
    expect([columns, rows, restCount]).toEqual([2, 4, 0]);
  });

  it('goes under a chart whose shape is exactly at the limit', () => {
    expect(layOut({ width: 180, height: 100 }, PAIR).placement).toBe('under');
  });

  it('gives the legend of a round chart all the width the circle leaves', () => {
    const { plot, legend } = layOut({ width: 340, height: 90 }, TASK_ENTRIES, 'round');
    expect([plot.width, legend.width]).toEqual([90, 240]);
  });

  it('is as wide as its widest name and value', () => {
    const { legend } = layOut({ width: 340, height: 90 }, PAIR);
    const widest = 18 + measureText('Avec photo', 12) + 17 + measureText('21 %', 12);
    expect(legend.width).toBeCloseTo(widest);
  });

  it('makes no room to count hidden names while it hides none', () => {
    const five = TASK_ENTRIES.slice(0, 5).map((entry) => ({ ...entry, name: 'Ali', value: null }));
    const { legend, restCount } = layOut({ width: 340, height: 90 }, five);
    expect(restCount).toBe(0);
    expect(legend.width).toBeCloseTo(18 + measureText('Ali', 12));
  });

  it('keeps long names whole in one column while the rows are enough', () => {
    const four = [1, 2, 3, 4].map((index) => ({
      ...PAIR[0]!,
      key: `${index}`,
      name: 'm'.repeat(20),
    }));
    const { columns, rows, shown } = layOut({ width: 340, height: 210 }, four);
    expect([columns, rows, shown.length]).toEqual([1, 4, 4]);
  });

  it('counts what two columns hide', () => {
    const { columns, rows, shown, restCount } = layOut({ width: 250, height: 155 }, TASK_ENTRIES);
    expect([columns, rows, shown.length, restCount]).toEqual([2, 3, 5, 7]);
  });

  it('counts the room of a value before showing it', () => {
    const { shown } = layOut({ width: 155, height: 90 }, PAIR, 'round');
    expect(shown.map(({ value }) => value)).toEqual([null, null]);
  });

  it('leaves out who has no part, in the room of every name so the chart never moves', () => {
    const size = { width: 340, height: 210 };
    const whole = layOut(size, TASK_ENTRIES);
    const drawn = TASK_ENTRIES.map((entry, index) => ({
      ...entry,
      nameCount: index === 2 || index === 5 ? 1 : 0,
    }));
    const { shown, restCount, rows, plot, legend } = layOut(size, drawn);
    expect(shown.map(({ key }) => key)).toEqual(['3', '6']);
    expect([restCount, rows, plot, legend]).toEqual([0, 1, whole.plot, whole.legend]);
  });

  it('shows a value that fits exactly', () => {
    const entry = { ...PAIR[0]!, name: 'Ali', value: '4' };
    const width = 18 + measureText('Ali', 12) + (17 + measureText('4', 12));
    expect(layOut({ width, height: 200 }, [entry]).shown[0]?.value).toBe('4');
  });

  it('names nobody in a tile too low for every name', () => {
    const none = { columns: 0, plot: { width: 340, height: 43 } };
    expect(layOut({ width: 340, height: 43 }, TASK_ENTRIES)).toMatchObject(none);
    expect(layOut({ width: 340, height: 43 }, PAIR).shown).toHaveLength(2);
  });

  it('names the one part each position holds, in a tile of one line', () => {
    const [first, last = []] = [0, 2].map((kept) =>
      TASK_ENTRIES.map((entry, index) => ({ ...entry, nameCount: index === kept ? 1 : 0 })),
    );
    const { shown, restCount } = layOut({ width: 340, height: 30 }, last, 'wide', [
      first ?? [],
      last,
    ]);
    expect([shown.map(({ key }) => key), restCount]).toEqual([['3'], 0]);
  });

  it('keeps one room for the widest name, value and count of the whole slider', () => {
    const size = { width: 340, height: 50 };
    const later = TASK_ENTRIES.map((entry) => ({ ...entry, name: 'Ali', nameCount: 90 }));
    const early = TASK_ENTRIES.map((entry) => ({ ...entry, name: 'Ali', value: '1' }));
    const positions = [early, later];
    const [first, last] = positions.map((entries) => layOut(size, entries, 'wide', positions));
    expect([first?.plot, first?.legend]).toEqual([last?.plot, last?.legend]);
    expect(layOut(size, early).legend.width).toBeLessThan(first?.legend.width ?? 0);
  });
});
