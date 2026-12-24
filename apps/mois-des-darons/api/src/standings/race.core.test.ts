import { describe, expect, it } from 'vitest';
import { buildScoredSuccess } from '../../../test/standings-utils';
import { traceRace } from './race.core';
import { rankMembers } from './ranking.core';

const LAST_MILLISECOND_BEFORE = new Date('2026-12-31T22:59:59.999Z');
const THIRD_DAY = new Date('2027-01-03T12:00:00+01:00');
const LAST_MILLISECOND_OF_JANUARY = new Date('2027-01-31T22:59:59.999Z');
const FEBRUARY = new Date('2027-02-14T12:00:00+01:00');

// @FollowsBlueprint test-pure-unit
describe('traceRace', () => {
  it('adds up the points of each member day after day, in the order of the ranking', () => {
    const successes = [
      buildScoredSuccess({ pseudo: 'Mamie Gâteau', points: 5, day: '2027-01-01' }),
      buildScoredSuccess({ pseudo: 'Papa Poule', points: 10, day: '2027-01-02' }),
      buildScoredSuccess({ pseudo: 'Mamie Gâteau', points: 2, day: '2027-01-03' }),
      buildScoredSuccess({ pseudo: 'Papa Poule', points: 7, day: '2027-01-02' }),
    ];
    expect(traceRace(successes, rankMembers(successes), THIRD_DAY)).toStrictEqual({
      days: ['2027-01-01', '2027-01-02', '2027-01-03'],
      lines: [
        { memberId: 'Papa Poule', pseudo: 'Papa Poule', cumulativePoints: [0, 17, 17] },
        { memberId: 'Mamie Gâteau', pseudo: 'Mamie Gâteau', cumulativePoints: [5, 5, 7] },
      ],
    });
  });

  it('has no day before 1 January, Paris time', () => {
    expect(traceRace([], [], LAST_MILLISECOND_BEFORE)).toEqual({ days: [], lines: [] });
  });

  it('stops on 31 January, however late it is read', () => {
    const { days } = traceRace([], [], FEBRUARY);
    expect(days).toHaveLength(31);
    expect(days.at(-1)).toBe('2027-01-31');
    expect(traceRace([], [], LAST_MILLISECOND_OF_JANUARY).days).toEqual(days);
  });
});
