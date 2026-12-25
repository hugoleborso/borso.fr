import { describe, expect, it } from 'vitest';
import {
  measureAxis,
  planAxisNames,
  planColumnNames,
  spreadApart,
  type AxisNames,
} from './axis-names.utils';
import { DAYS, MEMBERS, TASKS, WEEKDAYS } from './chart-drawing.test-utils';
import { measureText } from './chart-labels.utils';

const DAY_AXIS = { categories: DAYS, isOrdered: true };
const WEEKDAY_AXIS = { categories: WEEKDAYS, isOrdered: true };
const MEMBER_AXIS = { categories: MEMBERS, isOrdered: false };
const TASK_AXIS = { categories: TASKS, isOrdered: false };

const readTexts = ({ names }: AxisNames) => names.map(({ text }) => text);

const readCenters = (wanted: Parameters<typeof spreadApart>[0]) =>
  spreadApart(wanted, { from: 0, to: 100 }).map(({ center }) => center);

// @FollowsBlueprint test-pure-unit
describe('spreadApart', () => {
  it('leaves alone what already has its room', () => {
    const wanted = [10, 50].map((center) => ({ center, room: 20 }));
    expect(readCenters(wanted)).toEqual([10, 50]);
  });

  it('pushes neighbours apart, and keeps them all between the ends', () => {
    const low = [2, 4, 6].map((center) => ({ center, room: 20 }));
    expect(readCenters(low)).toEqual([10, 30, 50]);
    const high = [95, 96, 97].map((center) => ({ center, room: 20 }));
    expect(readCenters(high)).toEqual([50, 70, 90]);
  });
});

describe('measureAxis', () => {
  it('takes the longest names that fit, then shortens them', () => {
    expect(measureAxis(WEEKDAY_AXIS, 60, 12)).toBeCloseTo(measureText('Dimanche', 12));
    expect(measureAxis(WEEKDAY_AXIS, 40, 12)).toBeCloseTo(
      Math.max(...WEEKDAYS.map(({ names }) => measureText(names[1] ?? '', 12))),
    );
  });

  it('cuts a name that has no shorter one, never a day', () => {
    expect(measureAxis(TASK_AXIS, 80, 12)).toBeLessThanOrEqual(80);
    expect(measureAxis(DAY_AXIS, 2, 12)).toBeCloseTo(measureText('10', 12));
  });

  it('measures nothing without a category, or without a name', () => {
    expect(measureAxis({ categories: [], isOrdered: false }, 80, 12)).toBe(0);
    const gone = { categories: [{ key: 'gone', names: [] }], isOrdered: false };
    expect(measureAxis(gone, 80, 12)).toBe(0);
  });

  it('keeps the only name of a value while its neighbours shorten theirs', () => {
    const categories = [
      { key: 'long', names: ['aaaaaaaa', 'b'] },
      { key: 'only', names: ['cc'] },
    ];
    expect(measureAxis({ categories, isOrdered: true }, 20, 12)).toBeCloseTo(measureText('cc', 12));
  });
});

describe('planAxisNames', () => {
  it('names every value that fits', () => {
    const planned = planAxisNames(MEMBER_AXIS, { capacity: 8.9, room: 80, labelSize: 12 });
    expect(planned).toMatchObject({ shown: 8, hidden: 0 });
    expect(planned.names[1]).toEqual({ key: 'Grand Daron', index: 1, text: 'Grand Daron' });
  });

  it('keeps a line to count the names it leaves out', () => {
    const limits = { room: 80, labelSize: 12 };
    expect(planAxisNames(MEMBER_AXIS, { ...limits, capacity: 7.9 })).toMatchObject({
      shown: 6,
      hidden: 2,
    });
    expect(planAxisNames(MEMBER_AXIS, { ...limits, capacity: 0.4 })).toMatchObject({
      shown: 1,
      hidden: 7,
    });
  });

  it('shows every day, and skips their names evenly', () => {
    const planned = planAxisNames(DAY_AXIS, { capacity: 8, room: 30, labelSize: 12 });
    expect(planned).toMatchObject({ shown: 31, hidden: 0 });
    expect(readTexts(planned)).toEqual(['1', '5', '9', '13', '17', '21', '25', '29']);
  });
});

describe('planColumnNames', () => {
  const limits = { mostLines: 2, labelSize: 12 };

  it('writes short names on one line', () => {
    const planned = planColumnNames(MEMBER_AXIS, { ...limits, width: 700 });
    expect(planned).toMatchObject({ lines: 1, shown: 8, hidden: 0 });
    expect(readTexts(planned)).toEqual(MEMBERS.map(({ key }) => key));
  });

  it('writes names on two lines rather than cut them, where the height allows', () => {
    const twoLines = planColumnNames(MEMBER_AXIS, { ...limits, width: 400 });
    expect(twoLines).toMatchObject({ lines: 2, shown: 8, hidden: 0 });
    expect(readTexts(twoLines)).toEqual(MEMBERS.map(({ key }) => key));
    const oneLine = planColumnNames(MEMBER_AXIS, { ...limits, mostLines: 1, width: 400 });
    expect(oneLine).toMatchObject({ lines: 1, shown: 7, hidden: 1 });
  });

  it('stays on one line while the names fill it exactly', () => {
    const [name] = MEMBERS;
    const axis = { categories: [name!, name!], isOrdered: false };
    const width = (measureText('Moustache', 12) + 6) * 2;
    expect(planColumnNames(axis, { ...limits, width }).lines).toBe(1);
    expect(planColumnNames(axis, { ...limits, width: width - 1 }).lines).toBe(2);
  });

  it('cuts long names, and leaves out the smallest values before a name says nothing', () => {
    const planned = planColumnNames(TASK_AXIS, { ...limits, width: 200 });
    expect(planned).toMatchObject({ lines: 2, shown: 6, hidden: 3 });
    for (const text of readTexts(planned)) {
      expect(measureText(text, 12)).toBeLessThanOrEqual(200 / 3 - 6);
      expect(text.length).toBeGreaterThan(5);
    }
    expect(planColumnNames(TASK_AXIS, { ...limits, width: 20 })).toMatchObject({ shown: 2 });
  });

  it('shortens the days of the week, and skips days evenly', () => {
    expect(readTexts(planColumnNames(WEEKDAY_AXIS, { ...limits, width: 280 }))[0]).toBe('Lun.');
    const tight = planColumnNames(WEEKDAY_AXIS, { ...limits, width: 420 });
    expect(readTexts(tight).slice(0, 2)).toEqual(['Lun.', 'Mar.']);
    const days = planColumnNames(DAY_AXIS, { ...limits, width: 310 });
    expect(days).toMatchObject({ lines: 1, shown: 31, hidden: 0 });
    expect(readTexts(days).slice(0, 3)).toEqual(['1', '3', '5']);
  });
});
