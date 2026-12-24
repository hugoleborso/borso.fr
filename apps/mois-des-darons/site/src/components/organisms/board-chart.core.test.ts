import { DIMENSIONS } from '@domain/board.types';
import { describe, expect, it } from 'vitest';
import { buildBars, buildLine } from '../../../../test/board-content-utils';
import type { ValueGroup } from '../../lib/board-data/board-series.core';
import {
  addUpShares,
  hasOrderedCategories,
  listBarsLegend,
  listChartSeries,
  listChartShares,
  listLinesLegend,
  listSharesLegend,
} from './board-chart.core';

const LIGHT: ValueGroup = { color: '1', values: ['garage'], weight: 5 };
const HEAVY: ValueGroup = { color: '2', values: ['bedtime'], weight: 20 };
const OTHERS: ValueGroup = { color: 'other', values: ['a', 'b'], weight: 90 };
const SERIES = [
  { group: LIGHT, values: [5], total: 5, drawnCount: 1 },
  { group: HEAVY, values: [20], total: 20, drawnCount: 1 },
  { group: OTHERS, values: [90], total: 90, drawnCount: 2 },
];

const nameFirst = (group: ValueGroup) => group.values.join();
const nameColored = (color: string, group: ValueGroup) => `${color} ${nameFirst(group)}`;

// @FollowsBlueprint test-pure-unit
describe('hasOrderedCategories', () => {
  it('stands bars over time and lies them down over names', () => {
    expect(DIMENSIONS.filter(hasOrderedCategories)).toEqual(['day', 'weekday', 'hour']);
  });
});

describe('listChartSeries', () => {
  it('keeps the colour and the values, and nothing of who they are', () => {
    expect(listChartSeries([{ group: LIGHT, values: [1, null], total: 1, drawnCount: 1 }])).toEqual(
      [{ key: '1', color: '1', values: [1, null] }],
    );
  });
});

describe('listChartShares', () => {
  it('keeps the colour and the value of a part', () => {
    expect(listChartShares([{ group: OTHERS, value: 3, drawnCount: 1 }])).toEqual([
      { key: 'other', color: 'other', value: 3 },
    ]);
  });
});

describe('listBarsLegend', () => {
  it('names the largest first and the others last, without a value', () => {
    const legend = listBarsLegend(buildBars({ x: 'day', color: 'task' }), SERIES, nameColored);
    expect(legend).toEqual([
      { key: '2', color: '2', name: 'task bedtime', value: null, nameCount: 1 },
      { key: '1', color: '1', name: 'task garage', value: null, nameCount: 1 },
      { key: 'other', color: 'other', name: 'task a,b', value: null, nameCount: 2 },
    ]);
  });

  it('has no legend over one colour', () => {
    expect(listBarsLegend(buildBars(), SERIES, nameColored)).toEqual([]);
  });
});

describe('listLinesLegend', () => {
  const series = [
    { group: LIGHT, values: [1, 40, null], total: 40, drawnCount: 1 },
    { group: HEAVY, values: [2, 30, null], total: 30, drawnCount: 1 },
    { group: OTHERS, values: [null, null, null], total: 0, drawnCount: 1 },
  ];
  const write = (line: Parameters<typeof listLinesLegend>[0]) =>
    listLinesLegend(line, series, nameColored, String).map(({ key, value }) => [key, value]);

  it('ranks cumulated lines by where they stop, with the value there', () => {
    expect(write(buildLine())).toEqual([
      ['1', '40'],
      ['2', '30'],
      ['other', '0'],
    ]);
  });

  it('names each line after the value it draws', () => {
    const legend = listLinesLegend(buildLine(), series, nameColored, String);
    expect(legend.map(({ name }) => name)).toEqual([
      'member garage',
      'member bedtime',
      'member a,b',
    ]);
    const still = listLinesLegend(buildLine({ isCumulative: false }), series, nameColored, String);
    expect(still[0]?.name).toBe('member garage');
  });

  it('gives no value to a line whose last point is one hour among others', () => {
    expect(write(buildLine({ isCumulative: false }))).toEqual([
      ['1', null],
      ['2', null],
      ['other', null],
    ]);
  });

  it('has no legend over one line', () => {
    expect(write(buildLine({ color: null }))).toEqual([]);
  });
});

describe('listSharesLegend', () => {
  it('gives each part its share of what is on screen, the largest there first', () => {
    const shares = [
      { group: LIGHT, value: 3, drawnCount: 1 },
      { group: HEAVY, value: 1, drawnCount: 1 },
    ];
    expect(addUpShares(shares)).toBe(4);
    expect(listSharesLegend(shares, nameFirst).map(({ name, value }) => [name, value])).toEqual([
      ['garage', '75\u{A0}%'],
      ['bedtime', '25\u{A0}%'],
    ]);
  });

  it('has no legend at a position where nothing is shared', () => {
    expect(listSharesLegend([{ group: LIGHT, value: 0, drawnCount: 0 }], nameFirst)).toEqual([]);
  });
});
