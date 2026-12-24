import { describe, expect, it } from 'vitest';
import {
  buildSeries,
  CHART_SIZES,
  DAYS,
  expectReadableTexts,
  WEEKDAYS,
} from './chart-drawing.test-utils';
import { selectLabelSize } from './chart-labels.utils';
import { findTappedLine, layoutLines } from './lines-drawing.utils';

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
      {
        key: '1',
        color: '1',
        points: '29.5,72 76.5,6',
        spots: [
          { x: 29.5, y: 72 },
          { x: 76.5, y: 6 },
        ],
        end: { x: 76.5, y: 6 },
      },
      {
        key: '2',
        color: '2',
        points: '29.5,6',
        spots: [{ x: 29.5, y: 6 }],
        end: { x: 29.5, y: 6 },
      },
    ]);
    expect(texts.map(({ key }) => key)).toEqual(['tick 1', 'Lundi', 'Mardi']);
    expect(texts.at(-1)?.y).toBe(88);
  });
});

describe('the last point of a line', () => {
  it('keeps the room of its dot when the days are narrower than it', () => {
    const plot = { labelSize: 12, categories: DAYS, top: 1, writeValue: () => '' };
    const series = [buildSeries(DAYS.map(() => 1))];
    const place = (width: number) => {
      const { lines, left } = layoutLines({ ...plot, series, size: { width, height: 90 } });
      const spots = lines[0]?.spots ?? [];
      return { left, first: spots[0]?.x ?? 0, last: spots.at(-1)?.x ?? 0 };
    };
    expect(place(120).last).toBeCloseTo(115);
    const wide = place(1000);
    expect(1000 - wide.last).toBeCloseTo(wide.first - wide.left);
  });
});

describe('findTappedLine', () => {
  const FLAT = {
    key: 'flat',
    spots: [
      { x: 0, y: 100 },
      { x: 200, y: 100 },
    ],
  };
  const STEEP = {
    key: 'steep',
    spots: [
      { x: 0, y: 100 },
      { x: 30, y: 60 },
      { x: 60, y: 0 },
    ],
  };

  it('picks the line closest to the finger, between two of its points too', () => {
    expect(findTappedLine([FLAT, STEEP], { x: 120, y: 90 })).toBe('flat');
    expect(findTappedLine([FLAT, STEEP], { x: 45, y: 35 })).toBe('steep');
    expect(findTappedLine([STEEP, FLAT], { x: 15, y: 85 })).toBe('steep');
  });

  it('measures along a segment that starts away from the edge', () => {
    const far = {
      key: 'far',
      spots: [
        { x: 100, y: 0 },
        { x: 200, y: 100 },
      ],
    };
    expect(findTappedLine([far], { x: 130, y: 60 })).toBe('far');
    expect(findTappedLine([far], { x: 120, y: 70 })).toBeNull();
  });

  it('measures to the ends of a line, never past them', () => {
    expect(findTappedLine([FLAT], { x: 231, y: 100 })).toBe('flat');
    expect(findTappedLine([FLAT], { x: 233, y: 100 })).toBeNull();
    expect(findTappedLine([FLAT], { x: -33, y: 100 })).toBeNull();
  });

  it('picks nothing far from every line, or without a line', () => {
    expect(findTappedLine([FLAT], { x: 100, y: 132 })).toBe('flat');
    expect(findTappedLine([FLAT], { x: 100, y: 133 })).toBeNull();
    expect(findTappedLine([], { x: 100, y: 100 })).toBeNull();
  });

  it('reaches a line that holds a single point', () => {
    const lone = { key: 'lone', spots: [{ x: 50, y: 50 }] };
    expect(findTappedLine([lone], { x: 60, y: 60 })).toBe('lone');
    expect(findTappedLine([lone], { x: 90, y: 50 })).toBeNull();
  });
});
