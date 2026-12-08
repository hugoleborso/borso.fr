import { describe, expect, it } from 'vitest';
import {
  layoutScatter,
  placeCloseness,
  placeDays,
  selectCallList,
  selectClearLabels,
  selectDayAxisEnd,
  shortenName,
} from './neglected-scatter.core';

const PLOT = { left: 22, right: 322, top: 22, bottom: 222 };

function person(page: string, closeness: number | null, silentDays: number) {
  return { page, title: page, closeness, silentDays };
}

// @FollowsBlueprint test-pure-unit
describe('shortenName', () => {
  it('keeps the first word and the initial of the second, without the parenthesis', () => {
    expect(shortenName('Alice Martin (amie de fac)')).toBe('Alice M.');
    expect(shortenName('Bruno  Durand')).toBe('Bruno D.');
    expect(shortenName('Zoé')).toBe('Zoé');
    expect(shortenName('Zoé (voisine)')).toBe('Zoé');
    expect(shortenName('')).toBe('');
  });
});

describe('the two scales', () => {
  it('runs the day axis to 120 at least, else to the longest silence rounded up to 30', () => {
    expect(selectDayAxisEnd([])).toBe(120);
    expect(selectDayAxisEnd([person('a', 3, 40)])).toBe(120);
    expect(selectDayAxisEnd([person('a', 3, 121), person('b', 4, 12)])).toBe(150);
    expect(selectDayAxisEnd([person('a', 3, 150)])).toBe(150);
  });

  it('places the days on a square-root scale and the closeness upwards', () => {
    expect(placeDays(0, 120, PLOT)).toBe(22);
    expect(placeDays(30, 120, PLOT)).toBe(172);
    expect(placeDays(120, 120, PLOT)).toBe(322);
    expect(placeDays(-5, 120, PLOT)).toBe(22);
    expect(placeCloseness(5.5, 2.5, PLOT)).toBe(22);
    expect(placeCloseness(4, 2.5, PLOT)).toBe(122);
  });
});

describe('layoutScatter', () => {
  it('draws only the people with a closeness, and spreads one closeness and silence up and down by 11 px', () => {
    const layout = layoutScatter(
      [
        person('a', 4, 100),
        person('b', 4, 100),
        person('c', 4, 101),
        person('sans', null, 200),
        person('loin', 5, 10),
      ],
      336,
      252,
    );
    expect(layout.plot).toEqual(PLOT);
    expect(layout.points.map((point) => point.page)).toEqual(['c', 'a', 'b', 'loin']);
    const [first, second, third] = layout.points;
    expect(first?.y).toBe(122);
    expect(second?.y).toBe(133);
    expect(third?.y).toBe(111);
    expect(layout.points.map((point) => point.isBeyondThreshold)).toEqual([
      true,
      true,
      true,
      false,
    ]);
    expect(layout.points.map((point) => point.label)).toEqual(['c', null, null, 'loin']);
    expect(layout.points[3]?.y).toBeCloseTo(222 - (200 * 2.5) / 3);
    expect(layout.points.map((point) => Math.round(point.labelX))).toEqual([297, 296, 296, 109]);
    const edges = layoutScatter([person('loin', 4, 300), person('proche', 3, 0)], 336, 252);
    expect(edges.points.map((point) => point.labelX)).toEqual([306, 30]);
    expect(layout.thresholdX).toBeCloseTo(22 + 300 * Math.sqrt(90 / 120));
  });

  it('spreads only the silences that round to one step, and reads 90 days as beyond', () => {
    const layout = layoutScatter(
      [person('long', 3, 107), person('court', 3, 100), person('pile', 4, 90)],
      336,
      252,
    );
    const [longest, shorter, onThreshold] = layout.points;
    expect(longest?.y).toBe(shorter?.y);
    expect(onThreshold?.isBeyondThreshold).toBe(true);
  });

  it('ticks the days up to the axis end and draws the gridlines at 3, 4 and 5', () => {
    const layout = layoutScatter([person('a', 3, 250)], 336, 252);
    expect(layout.dayTicks.map((tick) => tick.days)).toEqual([0, 15, 30, 60, 120, 240]);
    expect(layout.closenessLines.map((line) => line.closeness)).toEqual([3, 4, 5]);
    const short = layoutScatter([person('a', 3, 20)], 336, 252);
    expect(short.dayTicks.map((tick) => tick.days)).toEqual([0, 15, 30, 60, 120]);
  });

  it('lowers the vertical floor so a low closeness stays inside the plot', () => {
    const layout = layoutScatter([person('a', 1, 20)], 336, 252);
    expect(layout.points[0]?.y).toBe(202);
  });
});

describe('selectCallList', () => {
  it('lists the people silent 90 days or more, closest first, then the longest silence', () => {
    expect(
      selectCallList([
        person('a', 3, 120),
        person('b', 5, 95),
        person('c', 3, 200),
        person('d', null, 300),
        person('e', 5, 89),
        person('f', 5, 90),
        person('g', null, 100),
        person('h', 0, 100),
      ]).map((listed) => listed.page),
    ).toEqual(['b', 'f', 'c', 'a', 'h', 'd', 'g']);
  });
});

describe('selectClearLabels', () => {
  it('labels a point unless a labelled one sits within 46 px across and 13 px down', () => {
    expect(
      selectClearLabels([
        { x: 0, y: 0 },
        { x: 45, y: 0 },
        { x: 90, y: 0 },
      ]),
    ).toEqual([true, false, true]);
    expect(
      selectClearLabels([
        { x: 0, y: 0 },
        { x: 45, y: 12 },
      ]),
    ).toEqual([true, false]);
    expect(
      selectClearLabels([
        { x: 0, y: 0 },
        { x: 0, y: 20 },
      ]),
    ).toEqual([true, true]);
    expect(
      selectClearLabels([
        { x: 0, y: 0 },
        { x: 46, y: 0 },
      ]),
    ).toEqual([true, true]);
    expect(
      selectClearLabels([
        { x: 0, y: 0 },
        { x: 0, y: 13 },
      ]),
    ).toEqual([true, true]);
  });
});
