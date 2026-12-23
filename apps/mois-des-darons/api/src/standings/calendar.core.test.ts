import { describe, expect, it } from 'vitest';
import { buildScoredSuccess } from '../../../test/standings-utils';
import { buildCalendar } from './calendar.core';
import { scoreSuccesses, type ValidSuccess } from './scored-success.core';

const LAST_MILLISECOND_OF_DECEMBER = new Date('2026-12-31T22:59:59.999Z');
const PARIS_MIDNIGHT_OF_JANUARY = new Date('2026-12-31T23:00:00.000Z');
const LAST_MILLISECOND_OF_FIRST_DAY = new Date('2027-01-01T22:59:59.999Z');
const PARIS_MIDNIGHT_OF_SECOND_DAY = new Date('2027-01-01T23:00:00.000Z');
const THIRD_DAY = new Date('2027-01-03T12:00:00+01:00');
const FEBRUARY = new Date('2027-02-14T12:00:00+01:00');

const ADOPTED_TASK = {
  id: 'task-1',
  title: 'Faire les courses',
  detail: null,
  limit: 'unlimited',
  proposedBy: { memberId: 'Papa Poule', pseudo: 'Papa Poule' },
  submittedAt: '2026-12-20T09:00:00.000Z',
  status: { kind: 'adopted', points: 15 },
  votes: [],
} as const;

function declareAt(declaredAt: Date): ValidSuccess {
  return {
    taskId: ADOPTED_TASK.id,
    memberId: 'Papa Poule',
    memberPseudo: 'Papa Poule',
    goalPoints: null,
    photoKey: null,
    declaredAt,
  };
}

// @FollowsBlueprint test-pure-unit
describe('buildCalendar', () => {
  it('has no day before 1 January, Paris time, then one from its first millisecond', () => {
    expect(buildCalendar([], LAST_MILLISECOND_OF_DECEMBER)).toEqual([]);
    expect(buildCalendar([], PARIS_MIDNIGHT_OF_JANUARY)).toEqual([
      { dayKey: '2027-01-01', points: 0, successes: [] },
    ]);
  });

  it('puts a success on its Paris day, on each side of midnight', () => {
    const successes = scoreSuccesses(
      [declareAt(LAST_MILLISECOND_OF_FIRST_DAY), declareAt(PARIS_MIDNIGHT_OF_SECOND_DAY)],
      [ADOPTED_TASK],
    );
    const calendar = buildCalendar(successes, PARIS_MIDNIGHT_OF_SECOND_DAY);
    expect(calendar.map(({ dayKey, points }) => [dayKey, points])).toEqual([
      ['2027-01-01', 15],
      ['2027-01-02', 15],
    ]);
  });

  it('keeps in its place a day nobody scored on', () => {
    const successes = [
      buildScoredSuccess({ points: 5, day: '2027-01-03' }),
      buildScoredSuccess({ points: 10, day: '2027-01-01' }),
      buildScoredSuccess({ points: 7, day: '2027-01-01' }),
    ];
    const calendar = buildCalendar(successes, THIRD_DAY);
    expect(calendar.map(({ dayKey, points }) => [dayKey, points])).toEqual([
      ['2027-01-01', 17],
      ['2027-01-02', 0],
      ['2027-01-03', 5],
    ]);
    expect(calendar[1]?.successes).toEqual([]);
  });

  it('names who scored what in a day, highest points first, then by pseudo and by task', () => {
    const day = '2027-01-01';
    const calendar = buildCalendar(
      [
        buildScoredSuccess({ pseudo: 'Zébulon', title: 'Faire les courses', points: 15, day }),
        buildScoredSuccess({ pseudo: 'Élan', title: 'Trier ses papiers', points: 15, day }),
        buildScoredSuccess({ pseudo: 'Élan', title: 'Aller courir', points: 15, day }),
        buildScoredSuccess({ pseudo: 'Fanfan', title: 'Aller courir', points: 40, day }),
      ],
      PARIS_MIDNIGHT_OF_JANUARY,
    );
    expect(calendar[0]?.successes).toStrictEqual([
      { memberId: 'Fanfan', pseudo: 'Fanfan', taskTitle: 'Aller courir', points: 40 },
      { memberId: 'Élan', pseudo: 'Élan', taskTitle: 'Aller courir', points: 15 },
      { memberId: 'Élan', pseudo: 'Élan', taskTitle: 'Trier ses papiers', points: 15 },
      { memberId: 'Zébulon', pseudo: 'Zébulon', taskTitle: 'Faire les courses', points: 15 },
    ]);
  });

  it('has the 31 days of January once it is over', () => {
    const calendar = buildCalendar([], FEBRUARY);
    expect(calendar).toHaveLength(31);
    expect(calendar.at(-1)?.dayKey).toBe('2027-01-31');
  });
});
