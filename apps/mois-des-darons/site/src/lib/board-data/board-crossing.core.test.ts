import { describe, expect, it } from 'vitest';
import { buildCrossing } from '../../../../test/board-content-utils';
import { buildBoardData, buildFact } from '../../../../test/board-data-utils';
import { composeCrossingFrame, readCrossing } from './board-crossing.core';

const MONTH = buildBoardData({
  days: ['2027-01-01', '2027-01-02'],
  facts: [
    buildFact({ points: 10, day: '2027-01-01' }),
    buildFact({ points: 30, day: '2027-01-02', member: 'pantoufle' }),
    buildFact({ points: 5, day: '2027-01-02', task: 'bedtime' }),
    buildFact({ points: 7, day: '2027-01-02', member: 'tondeuse' }),
  ],
});

type CrossingComponent = Parameters<typeof composeCrossingFrame>[0];

function readAt(component: CrossingComponent, position: number) {
  return readCrossing(component, composeCrossingFrame(component, MONTH), MONTH, position);
}

const DAY_BY_MEMBER = buildCrossing({ x: 'day', y: 'member', measure: 'points' });
const MEMBER_BY_DAY = buildCrossing({ x: 'member', y: 'day', measure: 'points' });
const UNTIL_A_DAY = { dimension: 'day', mode: 'until' } as const;

// @FollowsBlueprint test-pure-unit
describe('composeCrossingFrame', () => {
  it('keeps time in its order, and puts the largest names first', () => {
    expect(composeCrossingFrame(DAY_BY_MEMBER, MONTH)).toEqual({
      columns: ['2027-01-01', '2027-01-02'],
      rows: ['pantoufle', 'moustache', 'tondeuse'],
      top: 30,
    });
    expect(composeCrossingFrame(MEMBER_BY_DAY, MONTH)).toEqual({
      columns: ['pantoufle', 'moustache', 'tondeuse'],
      rows: ['2027-01-01', '2027-01-02'],
      top: 30,
    });
  });

  it('keeps the scale of the highest position of the slider', () => {
    const slider = { dimension: 'member', mode: 'only' } as const;
    const component = buildCrossing({ x: 'day', y: 'task', measure: 'points' });
    expect(composeCrossingFrame(component, MONTH).top).toBe(37);
    expect(composeCrossingFrame({ ...component, slider }, MONTH).top).toBe(30);
  });

  it('has a scale of 0 over nothing', () => {
    expect(composeCrossingFrame(DAY_BY_MEMBER, buildBoardData()).top).toBe(0);
  });

  it('leaves out a member without a goal, in columns as in rows', () => {
    const { rows } = composeCrossingFrame({ ...DAY_BY_MEMBER, measure: 'goal-share' }, MONTH);
    expect(rows).toEqual(['pantoufle', 'moustache']);
  });
});

describe('readCrossing', () => {
  it('counts what each pair shares, 0 included', () => {
    expect(readAt(DAY_BY_MEMBER, 0)).toEqual([
      [0, 30],
      [10, 5],
      [0, 7],
    ]);
    expect(readAt(MEMBER_BY_DAY, 0)).toEqual([
      [0, 10, 0],
      [30, 5, 7],
    ]);
  });

  it('divides by the goal of the member a pair belongs to, rounded down', () => {
    const measure = 'goal-share';
    expect(readAt({ ...DAY_BY_MEMBER, measure }, 0)).toEqual([
      [0, 50],
      [10, 5],
    ]);
    expect(readAt({ ...MEMBER_BY_DAY, measure }, 0)).toEqual([
      [0, 10],
      [50, 5],
    ]);
    const { rows } = composeCrossingFrame(DAY_BY_MEMBER, MONTH);
    const everyRow = { columns: ['2027-01-02'], rows };
    expect(readCrossing({ ...DAY_BY_MEMBER, measure }, everyRow, MONTH, 0)).toEqual([
      [50],
      [5],
      [null],
    ]);
  });

  it('leaves empty what its own slider has not reached, on either axis', () => {
    expect(readAt({ ...DAY_BY_MEMBER, slider: UNTIL_A_DAY }, 0)).toEqual([
      [0, null],
      [10, null],
      [0, null],
    ]);
    expect(readAt({ ...MEMBER_BY_DAY, slider: UNTIL_A_DAY }, 0)).toEqual([
      [0, 10, 0],
      [null, null, null],
    ]);
  });
});
