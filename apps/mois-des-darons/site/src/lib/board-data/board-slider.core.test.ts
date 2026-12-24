import { CLOSED_DIMENSION_VALUES } from '@domain/board-rules.core';
import { describe, expect, it } from 'vitest';
import { buildNumber, buildText } from '../../../../test/board-content-utils';
import { buildBoardData, buildFact } from '../../../../test/board-data-utils';
import {
  composeCourseKey,
  composeSliderCourse,
  listSliderPositions,
  selectFactsAtPosition,
  selectLastPosition,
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

describe('composeSliderCourse', () => {
  it('lists the stops of the slider, one second each while they are few', () => {
    const { slider } = UNTIL_A_DAY;
    expect(composeSliderCourse(buildNumber(UNTIL_A_DAY), MONTH)).toEqual({
      slider,
      positions: MONTH.days,
      stepMilliseconds: 1000,
    });
  });

  it('plays a longer time in eight seconds, and never faster than the eye follows', () => {
    const playOver = (count: number) =>
      composeSliderCourse(
        buildNumber(UNTIL_A_DAY),
        buildBoardData({ days: CLOSED_DIMENSION_VALUES.day.slice(0, count) }),
      )?.stepMilliseconds;
    expect(playOver(20)).toBe(400);
    expect(playOver(31)).toBeCloseTo(258, 0);
    const everyHour = buildBoardData({
      facts: [buildFact({ hour: '0' }), buildFact({ hour: '23' })],
    });
    const slider = { dimension: 'hour', mode: 'until' } as const;
    expect(composeSliderCourse(buildNumber({ slider }), everyHour)?.stepMilliseconds).toBeCloseTo(
      333,
      0,
    );
  });

  it('leaves a second to read a name, however many there are', () => {
    const members = Array.from({ length: 20 }, (_, index) => ({
      id: `m${index}`,
      pseudo: `Daron ${index}`,
      goalPoints: null,
    }));
    const slider = { dimension: 'member', mode: 'only' } as const;
    const course = composeSliderCourse(buildNumber({ slider }), buildBoardData({ members }));
    expect(course?.stepMilliseconds).toBe(1000);
  });

  it('has nothing to slide without a slider, or over fewer than two stops', () => {
    expect(composeSliderCourse(buildText(), MONTH)).toBeNull();
    expect(composeSliderCourse(buildNumber(), MONTH)).toBeNull();
    const playOver = (days: typeof MONTH.days) =>
      composeSliderCourse(buildNumber(UNTIL_A_DAY), buildBoardData({ days }));
    expect(playOver([])).toBeNull();
    expect(playOver(MONTH.days.slice(0, 1))).toBeNull();
    expect(playOver(MONTH.days.slice(0, 2))).not.toBeNull();
  });
});

describe('composeCourseKey', () => {
  const byMember = { dimension: 'member', values: ['pantoufle', 'moustache'] } as const;
  const byDay = { dimension: 'day', values: ['2027-01-02', '2027-01-05'] } as const;

  it('changes with what the slider runs over', () => {
    expect(composeCourseKey(buildNumber(UNTIL_A_DAY))).toBe('day');
    expect(composeCourseKey(buildNumber({ ...UNTIL_A_DAY, filters: [byMember, byDay] }))).toBe(
      'day 2027-01-02 2027-01-05',
    );
  });

  it('stays the same when the values the slider runs over do', () => {
    const slid = buildNumber({ ...ONE_DAY, title: 'Un jour', filters: [byMember] });
    expect(composeCourseKey(slid)).toBe('day');
  });

  it('is empty without a slider', () => {
    expect(composeCourseKey(buildNumber())).toBe('');
    expect(composeCourseKey(buildText())).toBe('');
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
