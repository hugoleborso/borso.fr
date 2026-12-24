import { describe, expect, it } from 'vitest';
import {
  DAYS_BEFORE_THE_FIRST,
  DAYS_OF_A_WEEK,
  layOutCalendarCells,
  selectDayFigureSize,
  selectShownDay,
} from './day-calendar.core';

function buildDay(dayNumber: number, points: number) {
  return { dayKey: `2027-01-0${dayNumber}`, points, successes: [] };
}

function readSteps(points: readonly number[]) {
  const cells = layOutCalendarCells(points.map((value, index) => buildDay(index + 1, value)));
  return cells.flatMap((cell) => (cell.kind === 'begun' ? [cell.heatStep] : []));
}

// @FollowsBlueprint test-pure-unit
describe('layOutCalendarCells', () => {
  it('lays out the 31 days of January 2027, which starts on a Friday', () => {
    const cells = layOutCalendarCells([]);
    expect(DAYS_BEFORE_THE_FIRST).toHaveLength(4);
    expect(cells).toHaveLength(31);
    expect(cells[0]).toEqual({ kind: 'to-come', dayKey: '2027-01-01', dayNumber: 1 });
    expect(cells.at(-1)).toEqual({ kind: 'to-come', dayKey: '2027-01-31', dayNumber: 31 });
  });

  it('heads its columns with a whole week, from a Monday to a Sunday', () => {
    expect(DAYS_OF_A_WEEK).toHaveLength(7);
    expect(DAYS_OF_A_WEEK[0]).toBe('2027-01-04');
    expect(DAYS_OF_A_WEEK.at(-1)).toBe('2027-01-10');
  });

  it('tells a day without points from a day still to come', () => {
    const cells = layOutCalendarCells([buildDay(1, 0)]);
    expect(cells[0]).toEqual({
      kind: 'begun',
      dayKey: '2027-01-01',
      dayNumber: 1,
      points: 0,
      heatStep: 'none',
    });
    expect(cells[1]?.kind).toBe('to-come');
  });

  it('darkens each day by fifths of the busiest one', () => {
    expect(readSteps([1, 20, 21, 40, 60, 80, 81, 100, 0])).toEqual([
      'faint',
      'faint',
      'light',
      'light',
      'medium',
      'strong',
      'darkest',
      'darkest',
      'none',
    ]);
    expect(readSteps([10, 50])).toEqual(['faint', 'darkest']);
  });
});

describe('selectShownDay', () => {
  const days = [buildDay(1, 10), buildDay(2, 20), buildDay(3, 30)];

  it('opens on the last day begun', () => {
    expect(selectShownDay(days, null)).toBe(days[2]);
  });

  it('shows the day tapped', () => {
    expect(selectShownDay(days, '2027-01-01')).toBe(days[0]);
  });

  it('shows nothing before the first day', () => {
    expect(selectShownDay([], null)).toBeNull();
  });
});

describe('selectDayFigureSize', () => {
  it.each([
    [0, 'large'],
    [999, 'large'],
    [1_000, 'medium'],
    [9_999, 'medium'],
    [10_000, 'small'],
    [99_999, 'small'],
  ])('sets a day of %i points in the %s figure, so it stays in its cell', (points, size) => {
    expect(selectDayFigureSize(points)).toBe(size);
  });
});
