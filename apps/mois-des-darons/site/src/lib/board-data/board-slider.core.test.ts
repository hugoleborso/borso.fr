import { describe, expect, it } from 'vitest';
import { buildNumber, buildText } from '../../../../test/board-content-utils';
import { buildBoardData, buildFact } from '../../../../test/board-data-utils';
import {
  listSliderPositions,
  selectFactsAtPosition,
  selectLastPosition,
  selectOpeningPosition,
  selectReachedValues,
} from './board-slider.core';

const MONTH = buildBoardData({
  facts: [
    buildFact({ points: 1, day: '2027-01-01' }),
    buildFact({ points: 2, day: '2027-01-02', member: 'pantoufle' }),
    buildFact({ points: 4, day: '2027-01-05' }),
  ],
});
const UNTIL_A_DAY = { filters: [], slider: { dimension: 'day', mode: 'until' } } as const;
const ONE_DAY = { filters: [], slider: { dimension: 'day', mode: 'only' } } as const;
const STILL = { filters: [], slider: null } as const;

function listPoints(slice: Parameters<typeof selectFactsAtPosition>[0], position: number) {
  return selectFactsAtPosition(slice, MONTH, position).facts.map(({ points }) => points);
}

// @FollowsBlueprint test-pure-unit
describe('listSliderPositions', () => {
  it('has one position for each value the filters keep, and none without a slider', () => {
    expect(listSliderPositions(UNTIL_A_DAY, MONTH)).toEqual(MONTH.days);
    const filters = [{ dimension: 'day', values: ['2027-01-02'] }] as const;
    expect(listSliderPositions({ ...ONE_DAY, filters }, MONTH)).toEqual(['2027-01-02']);
    expect(listSliderPositions(STILL, MONTH)).toEqual([]);
  });
});

describe('selectLastPosition', () => {
  it('is the last value, and the first one when there is none', () => {
    expect(selectLastPosition(ONE_DAY, MONTH)).toBe(4);
    expect(selectLastPosition(ONE_DAY, buildBoardData({ days: [] }))).toBe(0);
  });
});

describe('selectOpeningPosition', () => {
  it('opens a component on its last position, and a text on its only one', () => {
    expect(selectOpeningPosition(buildNumber(UNTIL_A_DAY), MONTH)).toBe(4);
    expect(selectOpeningPosition(buildText(), MONTH)).toBe(0);
  });
});

describe('selectReachedValues', () => {
  it('reaches everything up to the position, or the position alone', () => {
    expect(selectReachedValues(UNTIL_A_DAY, MONTH, 1)).toEqual(['2027-01-01', '2027-01-02']);
    expect(selectReachedValues(ONE_DAY, MONTH, 1)).toEqual(['2027-01-02']);
    expect(selectReachedValues(STILL, MONTH, 1)).toEqual([]);
  });
});

describe('selectFactsAtPosition', () => {
  it('keeps the successes up to the position, or those of the position alone', () => {
    expect(listPoints(UNTIL_A_DAY, 1)).toEqual([1, 2]);
    expect(listPoints(ONE_DAY, 1)).toEqual([2]);
  });

  it('keeps every success the filters keep without a slider', () => {
    expect(listPoints(STILL, 0)).toEqual([1, 2, 4]);
    const filters = [{ dimension: 'member', values: ['pantoufle'] }] as const;
    expect(listPoints({ ...STILL, filters }, 0)).toEqual([2]);
  });
});
