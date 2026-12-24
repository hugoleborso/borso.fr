import { describe, expect, it } from 'vitest';
import { buildLight, buildNumber } from '../../../../test/board-content-utils';
import { buildBoardData, buildFact } from '../../../../test/board-data-utils';
import { readFigure, readLight, selectFactGroup } from './board-reading.core';

const MONTH = buildBoardData({
  facts: [
    buildFact({ points: 40 }),
    buildFact({ points: 15, task: 'bedtime' }),
    buildFact({ points: 20, member: 'pantoufle', task: 'bedtime' }),
  ],
});
const ONLY_PANTOUFLE = { dimension: 'member', values: ['pantoufle'] } as const;
const ONLY_BEDTIMES = { dimension: 'task', values: ['bedtime'] } as const;

// @FollowsBlueprint test-pure-unit
describe('selectFactGroup', () => {
  it('keeps every success and every member without a filter', () => {
    expect(selectFactGroup(MONTH, [])).toEqual({ facts: MONTH.facts, members: MONTH.members });
  });

  it('keeps what each filter keeps', () => {
    const { facts, members } = selectFactGroup(MONTH, [ONLY_PANTOUFLE, ONLY_BEDTIMES]);
    expect(facts.map(({ points }) => points)).toEqual([20]);
    expect(members.map(({ pseudo }) => pseudo)).toEqual(['Pantoufle']);
  });

  it('keeps any of the values of one filter', () => {
    const filter = { dimension: 'member', values: ['pantoufle', 'moustache'] } as const;
    expect(selectFactGroup(MONTH, [filter]).facts).toHaveLength(3);
  });
});

describe('readFigure', () => {
  it('reads the measure of what the filters keep', () => {
    expect(readFigure(buildNumber({ filters: [ONLY_BEDTIMES] }), MONTH)).toBe(35);
  });

  it('is 0 when the filters keep no success', () => {
    const filters = [{ dimension: 'day', values: ['2027-01-30'] }] as const;
    expect(readFigure(buildNumber({ filters }), MONTH)).toBe(0);
  });

  it('divides by the goals of the members the filters keep', () => {
    const figure = buildNumber({ measure: 'goal-share', filters: [ONLY_PANTOUFLE] });
    expect(readFigure(figure, MONTH)).toBe(33);
  });
});

describe('readLight', () => {
  const byComparison = (threshold: number) =>
    (['>=', '<=', '='] as const).map(
      (comparison) =>
        readLight(buildLight({ measure: 'points', comparison, threshold }), MONTH).isOn,
    );

  it('compares the measure with the threshold, both sides of it and on it', () => {
    expect(byComparison(74)).toEqual([true, false, false]);
    expect(byComparison(75)).toEqual([true, true, true]);
    expect(byComparison(76)).toEqual([false, true, false]);
  });

  it('compares the value it shows, not the exact one', () => {
    const facts = [buildFact({ points: 10 }), buildFact({ points: 10 }), buildFact({ points: 11 })];
    const light = buildLight({ measure: 'points-per-success', comparison: '=', threshold: 10.3 });
    expect(readLight(light, buildBoardData({ facts }))).toEqual({ value: 10.3, isOn: true });
  });

  it.each(['>=', '<=', '='] as const)('stays off (%s) over nobody with a goal', (comparison) => {
    const light = buildLight({
      comparison,
      threshold: 0,
      filters: [{ dimension: 'member', values: ['tondeuse'] }],
    });
    expect(readLight(light, MONTH)).toEqual({ value: null, isOn: false });
  });
});
