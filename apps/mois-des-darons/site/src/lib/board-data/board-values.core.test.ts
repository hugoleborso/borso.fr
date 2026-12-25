import type { BoardComponent } from '@domain/board.types';
import { describe, expect, it } from 'vitest';
import {
  buildBars,
  buildBubbles,
  buildCrossing,
  buildLight,
  buildLine,
  buildNumber,
  buildShares,
  buildText,
} from '../../../../test/board-content-utils';
import { buildBoardData, buildFact } from '../../../../test/board-data-utils';
import { prepareValues } from './board-values.core';
import type { ValuesTable, ValuesWriting } from './board-values.types';

const WRITING: ValuesWriting = {
  nameDimension: (dimension) => `by ${dimension}`,
  nameMeasure: (measure) => `in ${measure}`,
  nameShare: () => 'share',
  nameValue: (_dimension, value) => value,
  nameGroup: (_dimension, { color, values }) => (color === 'other' ? 'others' : values.join()),
  writeFigure: (_measure, value) => (value === null ? 'no goal' : String(value)),
  writeShare: (value, total) => `${Math.round((value * 100) / total)}%`,
};
const DATA = buildBoardData({
  facts: [
    buildFact({ points: 10, day: '2027-01-01' }),
    buildFact({ points: 30, day: '2027-01-02', member: 'pantoufle', task: 'bedtime', hour: '22' }),
    buildFact({ points: 5, day: '2027-01-02', hour: '21' }),
  ],
  days: ['2027-01-01', '2027-01-02', '2027-01-03'],
});
const UNTIL_A_DAY = { dimension: 'day', mode: 'until' } as const;
const ONLY_NOBODY = [{ dimension: 'member', values: ['gone'] }] as const;
const LAST = 2;

function listRows({ rows }: ValuesTable): readonly string[] {
  return rows.map(({ color, name, figures }) =>
    [...(color === null ? [] : [`#${color}`]), name, ...figures].join(' '),
  );
}

function read(component: BoardComponent, position = LAST, tappedKey: string | null = null) {
  const { opened, pickedKey, table } = prepareValues(component, DATA, WRITING)!(
    position,
    tappedKey,
  );
  return {
    opened: opened?.name ?? null,
    headings: table.headings,
    rows: listRows(table),
    tapEffects: table.rows.map(({ tapEffect }) => tapEffect),
    pickedKey,
  };
}

// @FollowsBlueprint test-pure-unit
describe('prepareValues', () => {
  it('has no value for a text, nor for a number or a light without a slider', () => {
    expect(prepareValues(buildText(), DATA, WRITING)).toBeNull();
    expect(prepareValues(buildNumber(), DATA, WRITING)).toBeNull();
    expect(prepareValues(buildLight(), DATA, WRITING)).toBeNull();
  });

  it.each([
    buildShares({ filters: ONLY_NOBODY }),
    buildBars({ filters: ONLY_NOBODY }),
    buildLine({ filters: ONLY_NOBODY }),
    buildBubbles({ filters: ONLY_NOBODY }),
    buildCrossing({ filters: ONLY_NOBODY }),
  ])('has no value where the $kind have nothing to draw', (component) => {
    expect(prepareValues(component, DATA, WRITING)).toBeNull();
  });

  it('gives a number and a light at every position of their slider', () => {
    const slider = UNTIL_A_DAY;
    expect(read(buildNumber({ slider }), 0)).toEqual({
      opened: null,
      headings: ['by day', 'in points'],
      rows: ['2027-01-01 10', '2027-01-02 45', '2027-01-03 45'],
      tapEffects: [null, null, null],
      pickedKey: null,
    });
    expect(read(buildLight({ slider })).rows.at(-1)).toBe('2027-01-03 28');
    const filters = [{ dimension: 'member', values: ['tondeuse'] }] as const;
    expect(read(buildLight({ slider, filters })).rows[0]).toBe('2027-01-01 no goal');
  });

  it('keeps a number in the order of its slider, whatever its values', () => {
    const slider = { dimension: 'member', mode: 'only' } as const;
    for (const component of [buildNumber({ slider }), buildLight({ slider, measure: 'points' })]) {
      const figures = read(component).rows.map((row) => Number(row.split(' ').at(-1)));
      expect(figures).toEqual([15, 30, 0]);
    }
  });

  it('gives each share its value and its part, the largest first', () => {
    const shares = buildShares({ by: 'member', slider: UNTIL_A_DAY });
    expect(read(shares)).toEqual({
      opened: null,
      headings: ['by member', 'in points', 'share'],
      rows: ['#2 pantoufle 30 67%', '#1 moustache 15 33%'],
      tapEffects: ['pick', 'pick'],
      pickedKey: null,
    });
    expect(read(shares, 0).rows).toEqual(['#1 moustache 10 100%']);
    expect(read(shares, 0, '2').rows).toEqual(['#1 moustache 10 100%', '#2 pantoufle 0 0%']);
  });

  it('keeps the list when a share is touched, and marks it', () => {
    const touched = read(buildShares({ by: 'member' }), 0, '1');
    expect(touched.opened).toBeNull();
    expect(touched.rows).toHaveLength(2);
    expect(touched.pickedKey).toBe('1');
  });

  it('writes no part of nothing at a position without a success', () => {
    const slider = { dimension: 'day', mode: 'only' } as const;
    const shares = buildShares({ by: 'member', slider });
    expect(read(shares).rows).toEqual([]);
    expect(read(shares, LAST, '2').rows).toEqual(['#2 pantoufle 0 0%']);
  });

  it('leaves out of stacked bars who has no part at a position, unless touched', () => {
    const bars = buildBars({ x: 'task', color: 'member', slider: UNTIL_A_DAY });
    expect(read(bars).rows).toEqual(['#2 pantoufle 30', '#1 moustache 15']);
    expect(read(bars, 0).rows).toEqual(['#1 moustache 10']);
    expect(read(bars, 0, '2')).toMatchObject({ opened: 'pantoufle' });
  });

  it('opens the others of the shares on those worth something at a position', () => {
    const tasks = Array.from({ length: 10 }, (_, index) => ({ id: `t${index}`, title: '' }));
    const facts = tasks.map(({ id }, index) =>
      buildFact({ task: id, points: 10 + index, day: index === 1 ? '2027-01-01' : '2027-01-02' }),
    );
    const { table } = prepareValues(
      buildShares({ by: 'task', slider: UNTIL_A_DAY }),
      buildBoardData({ tasks, facts }),
      WRITING,
    )!(0, 'other');
    expect(listRows(table)).toEqual(['t1 11 100%']);
  });

  it('opens the others of the shares on each task they hold, the largest first', () => {
    const tasks = Array.from({ length: 10 }, (_, index) => ({ id: `t${index}`, title: '' }));
    const facts = tasks.map(({ id }, index) => buildFact({ task: id, points: 10 + index }));
    const readValues = prepareValues(
      buildShares({ by: 'task' }),
      buildBoardData({ tasks, facts }),
      WRITING,
    )!;
    const { rows } = readValues(0, null).table;
    expect(rows.map(({ name }) => name)).toEqual([
      't9',
      't8',
      't7',
      't6',
      't5',
      't4',
      't3',
      'others',
    ]);
    expect(rows.map(({ tapEffect }) => tapEffect).slice(-2)).toEqual(['pick', 'open']);
    const { opened, table } = readValues(0, 'other');
    expect(opened?.figures).toEqual(['33', '23%']);
    expect(table.headings).toEqual(['by task', 'in points', 'share']);
    expect(listRows(table)).toEqual(['t2 12 8%', 't1 11 8%', 't0 10 7%']);
  });

  it('gives bars of one colour a row each, blank past the slider', () => {
    const bars = buildBars({ x: 'day', slider: UNTIL_A_DAY });
    expect(read(bars, 1)).toEqual({
      opened: null,
      headings: ['by day', 'in points'],
      rows: ['2027-01-01 10', '2027-01-02 35', '2027-01-03 '],
      tapEffects: [null, null, null],
      pickedKey: null,
    });
  });

  it('gives each line its total, then its own values once touched', () => {
    const line = buildLine({ slider: UNTIL_A_DAY });
    expect(read(line)).toEqual({
      opened: null,
      headings: ['by member', 'in points'],
      rows: ['#2 pantoufle 30', '#1 moustache 15', '#3 tondeuse 0'],
      tapEffects: ['open', 'open', 'open'],
      pickedKey: null,
    });
    expect(read(line, 1, '1')).toMatchObject({
      opened: 'moustache',
      headings: ['by day', 'in points'],
      rows: ['2027-01-01 10', '2027-01-02 15', '2027-01-03 '],
      tapEffects: [null, null, null],
    });
  });

  it('rounds the total of a line as the screen does', () => {
    const line = buildLine({ y: 'goal-share', isCumulative: false });
    expect(read(line).rows).toEqual(['#2 pantoufle 50', '#1 moustache 15']);
    const average = buildLine({ y: 'points-per-success', color: 'proof', isCumulative: false });
    const facts = [1, 1, 2].map((points) => buildFact({ points }));
    const { table } = prepareValues(average, buildBoardData({ facts }), WRITING)!(LAST, null);
    expect(listRows(table)[0]).toBe('#2 without 1.3');
  });

  it('gives a bubble its three measures, the highest first, and blanks before its first success', () => {
    const bubbles = buildBubbles({ slider: UNTIL_A_DAY });
    expect(read(bubbles)).toEqual({
      opened: null,
      headings: ['by member', 'in points', 'in active-days', 'in successes'],
      rows: ['pantoufle 30 1 1', 'moustache 15 2 2'],
      tapEffects: [null, null],
      pickedKey: null,
    });
    expect(read(bubbles, 0).rows).toEqual(['moustache 10 1 1', 'pantoufle   ']);
  });

  it('puts first who is the largest at the position, and keeps time in its order', () => {
    const slider = UNTIL_A_DAY;
    const bars = buildBars({ x: 'member', slider });
    expect(read(bars, 0).rows).toEqual(['moustache 10', 'pantoufle 0', 'tondeuse 0']);
    expect(read(bars).rows).toEqual(['pantoufle 30', 'moustache 15', 'tondeuse 0']);
    const line = buildLine({ slider });
    expect(read(line, 0).rows[0]).toBe('#1 moustache 10');
    const crossing = buildCrossing({ x: 'day', measure: 'points', slider });
    expect(read(crossing, 0).rows[0]).toBe('moustache 10');
    const turned = buildCrossing({ x: 'member', y: 'day', measure: 'points' });
    expect(read(turned, 0, '2027-01-01').rows[0]).toBe('moustache 10');
  });

  it('writes no figure for a line over nobody with a goal, and puts it last', () => {
    const line = buildLine({
      x: 'weekday',
      y: 'goal-share',
      slider: { dimension: 'member', mode: 'only' },
      isCumulative: false,
    });
    expect(read(line, 0).rows).toEqual(['#1 moustache 15', '#2 pantoufle no goal']);
  });

  it('writes once a measure a bubble uses twice', () => {
    expect(read(buildBubbles({ size: 'points' })).headings).toEqual([
      'by member',
      'in points',
      'in active-days',
    ]);
  });

  it('gives each row of a crossing its total, then its own cells once touched', () => {
    const crossing = buildCrossing({ x: 'day', measure: 'points', slider: UNTIL_A_DAY });
    expect(read(crossing, 1)).toEqual({
      opened: null,
      headings: ['by member', 'in points'],
      rows: ['pantoufle 30', 'moustache 15', 'tondeuse 0'],
      tapEffects: ['open', 'open', 'open'],
      pickedKey: null,
    });
    expect(read(crossing, 1, 'moustache')).toMatchObject({
      opened: 'moustache',
      headings: ['by day', 'in points'],
      rows: ['2027-01-01 10', '2027-01-02 5', '2027-01-03 '],
    });
    expect(read({ ...crossing, kind: 'bars-3d' }, 1)).toEqual(read(crossing, 1));
  });

  it('gives every row of a crossing without a slider', () => {
    expect(read(buildCrossing({ measure: 'points' })).rows).toEqual([
      'pantoufle 30',
      'moustache 15',
      'tondeuse 0',
    ]);
  });

  it('leaves blank a row its slider has not reached', () => {
    const crossing = buildCrossing({
      x: 'member',
      y: 'day',
      measure: 'points-per-success',
      slider: UNTIL_A_DAY,
    });
    expect(read(crossing, 1).rows).toEqual(['2027-01-01 10', '2027-01-02 17.5', '2027-01-03 ']);
  });
});
