import { describe, expect, it } from 'vitest';
import { buildBars, buildLine, buildShares } from '../../../../test/board-content-utils';
import { buildBoardData, buildFact } from '../../../../test/board-data-utils';
import type { SeriesColor } from '../series-color.types';
import {
  composeSeriesFrame,
  composeSharesFrame,
  listShareGroups,
  readSeries,
  readShares,
  selectChartAbsence,
  sortLargestFirst,
} from './board-series.core';

const MONTH = buildBoardData({
  facts: [
    buildFact({ points: 10, day: '2027-01-01' }),
    buildFact({ points: 30, day: '2027-01-02', member: 'pantoufle' }),
    buildFact({ points: 5, day: '2027-01-02', task: 'bedtime' }),
    buildFact({ points: 7, day: '2027-01-04', member: 'tondeuse' }),
  ],
});
const TASKS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
const MANY_TASKS = buildBoardData({
  tasks: TASKS.map((id) => ({ id, title: id })),
  facts: TASKS.flatMap((task, index) =>
    task === 'j' ? [] : [buildFact({ task, points: task === 'a' ? 1 : 10 + index })],
  ),
});

type SeriesComponent = Parameters<typeof composeSeriesFrame>[0];

function readValuesAt(component: SeriesComponent, position: number, data = MONTH) {
  const frame = composeSeriesFrame(component, data);
  return readSeries(component, frame, data, position).map(({ values }) => values);
}

function countDrawn(component: SeriesComponent, position: number) {
  const frame = composeSeriesFrame(component, MANY_TASKS);
  return readSeries(component, frame, MANY_TASKS, position).map(({ drawnCount }) => drawnCount);
}

function explain(component: SeriesComponent) {
  return selectChartAbsence(component, composeSeriesFrame(component, MONTH).groups, MONTH);
}

const sortColors = (items: readonly (readonly [SeriesColor, number | null, number])[]) =>
  sortLargestFirst(
    items.map(([color, value, weight]) => ({ value, group: { color, values: [], weight } })),
    ({ value }) => value,
  ).map(({ group }) => group.color);

// @FollowsBlueprint test-pure-unit
describe('composeSeriesFrame', () => {
  it('orders names from the largest to the smallest, those with nothing last', () => {
    const { categories, top } = composeSeriesFrame(buildBars({ x: 'member' }), MONTH);
    expect(categories).toEqual(['pantoufle', 'moustache', 'tondeuse']);
    expect(top).toBe(30);
  });

  it('keeps time in its order, empty days included', () => {
    expect(composeSeriesFrame(buildBars({ x: 'day' }), MONTH).categories).toEqual(MONTH.days);
  });

  it('scales stacked bars on their total, and lines on the highest one', () => {
    const settings = { x: 'day', color: 'member', isCumulative: false } as const;
    expect(composeSeriesFrame(buildBars(settings), MONTH).top).toBe(35);
    expect(composeSeriesFrame(buildLine(settings), MONTH).top).toBe(30);
  });

  it('keeps the scale of the highest position of the slider', () => {
    const slider = { dimension: 'day', mode: 'only' } as const;
    expect(composeSeriesFrame(buildBars({ x: 'task', slider }), MONTH).top).toBe(30);
  });

  it('leaves out a member without a goal', () => {
    const { categories } = composeSeriesFrame(buildBars({ y: 'goal-share' }), MONTH);
    expect(categories).toEqual(['pantoufle', 'moustache']);
    const line = buildLine({ y: 'goal-share' });
    expect(composeSeriesFrame(line, MONTH).groups.map(({ values }) => values)).toEqual([
      ['moustache'],
      ['pantoufle'],
    ]);
  });

  it('has a scale of 0 over nothing', () => {
    const filters = [{ dimension: 'member', values: ['tondeuse'] }] as const;
    const { groups, top } = composeSeriesFrame(buildLine({ y: 'goal-share', filters }), MONTH);
    expect(groups).toEqual([]);
    expect(top).toBe(0);
  });
});

describe('the colours of a chart', () => {
  it('gives a value the colour of its rank among all, whatever the filters keep', () => {
    const filters = [{ dimension: 'member', values: ['tondeuse', 'pantoufle'] }] as const;
    const { groups } = composeSeriesFrame(buildLine({ filters }), MONTH);
    expect(groups.map(({ color, values }) => [color, ...values])).toEqual([
      ['2', 'pantoufle'],
      ['3', 'tondeuse'],
    ]);
  });

  it('gives one colour to a chart that asks for none', () => {
    const { groups } = composeSeriesFrame(buildLine({ color: null }), MONTH);
    expect(groups).toEqual([{ color: '1', values: [], weight: 52 }]);
    const filters = [{ dimension: 'member', values: ['tondeuse'] }] as const;
    const nobody = buildBars({ x: 'day', y: 'goal-share', filters });
    expect(composeSeriesFrame(nobody, MONTH).groups).toEqual([]);
  });

  it('names the 7 largest past 8 values, and groups the others', () => {
    const groups = listShareGroups(buildShares({ by: 'task' }), MANY_TASKS);
    expect(groups.map(({ color, values }) => [color, ...values])).toEqual([
      ['1', 'c'],
      ['2', 'd'],
      ['3', 'e'],
      ['4', 'f'],
      ['5', 'g'],
      ['6', 'h'],
      ['7', 'i'],
      ['other', 'a', 'b'],
    ]);
  });

  it('names each of them once the filters keep 8', () => {
    const filters = [{ dimension: 'task', values: TASKS.slice(0, 8) }] as const;
    const groups = listShareGroups(buildShares({ by: 'task', filters }), MANY_TASKS);
    expect(groups.map(({ color, values }) => [color, ...values])).toEqual([
      ['1', 'a'],
      ['2', 'b'],
      ['3', 'c'],
      ['4', 'd'],
      ['5', 'e'],
      ['6', 'f'],
      ['7', 'g'],
      ['8', 'h'],
    ]);
  });

  it('gives the eighth of 8 values its own colour, even alone', () => {
    const tasks = TASKS.slice(0, 8).map((id) => ({ id, title: id }));
    const eightTasks = buildBoardData({ tasks, facts: [buildFact({ task: 'h' })] });
    const [group] = listShareGroups(buildShares({ by: 'task' }), eightTasks);
    expect(group?.color).toBe('8');
  });

  it('keeps a line for who did nothing, but no colour of a bar', () => {
    const idle = buildBoardData({ facts: [buildFact()] });
    const settings = { x: 'day', color: 'member' } as const;
    expect(composeSeriesFrame(buildLine(settings), idle).groups).toHaveLength(3);
    expect(composeSeriesFrame(buildBars(settings), idle).groups).toHaveLength(1);
  });

  it('counts the others anew rather than adding their shares of a goal', () => {
    const members = TASKS.map((id) => ({ id, pseudo: id, goalPoints: 100 }));
    const facts = TASKS.map((member) => buildFact({ member, points: member > 'c' ? 50 : 10 }));
    const line = buildLine({ y: 'goal-share' });
    const others = readValuesAt(line, 0, buildBoardData({ members, facts })).at(-1);
    expect(others?.at(-1)).toBe(10);
  });
});

describe('readSeries', () => {
  it('counts each category alone, or everything up to it', () => {
    const bars = buildBars({ x: 'day' });
    expect(readValuesAt(bars, 0)).toEqual([[10, 35, 0, 7, 0]]);
    expect(readValuesAt({ ...bars, isCumulative: true }, 0)).toEqual([[10, 45, 45, 52, 52]]);
  });

  it('counts a member active before once, because it never adds values up', () => {
    const line = buildLine({ y: 'members', color: null });
    expect(readValuesAt(line, 0)).toEqual([[1, 2, 2, 3, 3]]);
  });

  it('divides by the goal of the member of the bar', () => {
    expect(readValuesAt(buildBars({ y: 'goal-share' }), 0)).toEqual([[50, 15]]);
  });

  it('stops at the slider that moves its own axis', () => {
    const slider = { dimension: 'day', mode: 'until' } as const;
    const line = buildLine({ color: null, slider });
    expect(readValuesAt(line, 1)).toEqual([[10, 45, null, null, null]]);
    const only = { ...line, slider: { dimension: 'day', mode: 'only' } } as const;
    expect(readValuesAt(only, 1)).toEqual([[null, 35, null, null, null]]);
  });

  it('keeps every category while another dimension slides', () => {
    const slider = { dimension: 'member', mode: 'only' } as const;
    expect(readValuesAt(buildBars({ x: 'task', slider }), 1)).toEqual([[30, 0]]);
  });

  it('leaves a gap where the slider holds nobody with a goal', () => {
    const slider = { dimension: 'member', mode: 'only' } as const;
    const bars = buildBars({ x: 'task', y: 'goal-share', slider });
    expect(readValuesAt(bars, 2)).toEqual([[null, null]]);
  });
});

describe('the values a series draws at a position', () => {
  const slider = { dimension: 'task', mode: 'only' } as const;

  it('counts in stacked bars only those that have a part', () => {
    const bars = buildBars({ x: 'day', color: 'task' });
    expect(countDrawn(bars, 0)).toEqual([1, 1, 1, 1, 1, 1, 1, 2]);
    expect(countDrawn({ ...bars, slider }, 0)).toEqual([0, 0, 0, 0, 0, 0, 0, 1]);
  });

  it('counts nobody in bars of one colour', () => {
    expect(countDrawn(buildBars({ x: 'day' }), 0)).toEqual([0]);
  });

  it('counts every line, flat ones too', () => {
    const line = buildLine({ color: 'task', slider });
    expect(countDrawn(line, 0)).toEqual([1, 1, 1, 1, 1, 1, 1, 3]);
  });
});

describe('readShares', () => {
  it('reads each part at a position, without moving a colour', () => {
    const slider = { dimension: 'day', mode: 'until' } as const;
    const shares = buildShares({ by: 'member', slider });
    const groups = listShareGroups(shares, MONTH);
    const read = (position: number) =>
      readShares(shares, groups, MONTH, position).map(({ group, value, drawnCount }) => [
        group.color,
        value,
        drawnCount,
      ]);
    expect(read(0)).toEqual([
      ['1', 10, 1],
      ['2', 0, 0],
      ['3', 0, 0],
    ]);
    expect(read(4)).toEqual([
      ['1', 15, 1],
      ['2', 30, 1],
      ['3', 7, 1],
    ]);
  });
});

describe('composeSharesFrame', () => {
  it('holds the shares of each position of the slider', () => {
    const slider = { dimension: 'day', mode: 'only' } as const;
    const { groups, sharesByPosition } = composeSharesFrame(
      buildShares({ by: 'member', slider }),
      MONTH,
    );
    expect(groups.map(({ values }) => values)).toEqual([
      ['moustache'],
      ['pantoufle'],
      ['tondeuse'],
    ]);
    expect(sharesByPosition.map((shares) => shares.map(({ value }) => value))).toEqual([
      [10, 0, 0],
      [5, 30, 0],
      [0, 0, 0],
      [0, 0, 7],
      [0, 0, 0],
    ]);
  });
});

describe('sortLargestFirst', () => {
  it('puts the others last, whatever they are worth', () => {
    expect(
      sortColors([
        ['other', 90, 90],
        ['1', 5, 5],
        ['2', 7, 7],
      ]),
    ).toEqual(['2', '1', 'other']);
  });

  it('puts the heaviest of the month first between equals, blanks included', () => {
    expect(
      sortColors([
        ['1', null, 1],
        ['2', null, 9],
        ['3', 4, 2],
        ['4', 4, 8],
      ]),
    ).toEqual(['4', '3', '2', '1']);
  });
});

describe('selectChartAbsence', () => {
  it('draws a chart that has successes and goals', () => {
    expect(explain(buildBars())).toBeNull();
  });

  it('says the filters leave no success', () => {
    const filters = [{ dimension: 'day', values: ['2027-01-03'] }] as const;
    expect(explain(buildBars({ filters }))).toBe('no-success');
  });

  it('says nobody has a goal, on the axis or in the colours', () => {
    const filters = [{ dimension: 'member', values: ['tondeuse'] }] as const;
    expect(explain(buildBars({ y: 'goal-share', filters }))).toBe('no-goal');
    expect(explain(buildLine({ y: 'goal-share', filters }))).toBe('no-goal');
  });
});
