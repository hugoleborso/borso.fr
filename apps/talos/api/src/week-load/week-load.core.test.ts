import { describe, expect, it } from 'vitest';
import { parseWeekLoad } from './week-load.core';

const TODAY = '2026-12-09';
const GENERATED_AT = '2026-12-07T03:00:00+01:00';

const MONDAY = {
  date: '2026-12-07',
  heures_reunion: 5.5,
  heures_a_confirmer: 1,
  soiree: 'Dîner chez des amis',
  soiree_type: 'reunion',
  charge: 'orange',
  sport: null,
};

function weekFile(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    genere: GENERATED_AT,
    du: '2026-12-07',
    au: '2026-12-13',
    note: 4,
    verdict: 'chargee',
    conseil: 'Semaine chargée, garde tes soirées pour te reposer.',
    jours: [MONDAY],
    echeances: 3,
    sources_ko: [],
    ...overrides,
  });
}

// @FollowsBlueprint test-pure-unit
describe('parseWeekLoad', () => {
  it('reads the French keys of the state into the English shape', () => {
    expect(parseWeekLoad(weekFile(), TODAY)).toStrictEqual({
      generatedAt: GENERATED_AT,
      from: '2026-12-07',
      to: '2026-12-13',
      score: 4,
      verdict: 'busy',
      advice: 'Semaine chargée, garde tes soirées pour te reposer.',
      deadlineCount: 3,
      days: [
        {
          date: '2026-12-07',
          meetingHours: 5.5,
          hoursToConfirm: 1,
          evening: 'Dîner chez des amis',
          eveningKind: 'meeting',
          load: 'orange',
          sport: null,
        },
      ],
    });
  });

  it('answers no week when the state is missing or unreadable', () => {
    expect(parseWeekLoad(null, TODAY)).toBeNull();
    expect(parseWeekLoad('{', TODAY)).toBeNull();
    expect(parseWeekLoad(weekFile({ genere: undefined }), TODAY)).toBeNull();
    expect(parseWeekLoad(weekFile({ genere: '' }), TODAY)).toBeNull();
    expect(parseWeekLoad(weekFile({ du: 'lundi' }), TODAY)).toBeNull();
    expect(parseWeekLoad(weekFile({ au: undefined }), TODAY)).toBeNull();
  });

  it('answers the week from its first day to its last, and none outside', () => {
    expect(parseWeekLoad(weekFile(), '2026-12-07')?.from).toBe('2026-12-07');
    expect(parseWeekLoad(weekFile(), '2026-12-13')?.to).toBe('2026-12-13');
    expect(parseWeekLoad(weekFile(), '2026-12-06')).toBeNull();
    expect(parseWeekLoad(weekFile(), '2026-12-14')).toBeNull();
  });

  it.each([
    [1, 1],
    [5, 5],
    [0, null],
    [6, null],
    [3.5, null],
    ['4', null],
    [undefined, null],
  ])('reads a note of %s as the score %s', (note, score) => {
    expect(parseWeekLoad(weekFile({ note }), TODAY)?.score).toBe(score);
  });

  it.each([
    ['legere', 'light'],
    ['normale', 'normal'],
    ['chargee', 'busy'],
    ['intense', null],
    [4, null],
    [undefined, null],
  ])('reads the verdict %s as %s', (verdict, expected) => {
    expect(parseWeekLoad(weekFile({ verdict }), TODAY)?.verdict).toBe(expected);
  });

  it('reads an absent or empty advice and a count that is not a whole number as none', () => {
    expect(parseWeekLoad(weekFile({ conseil: '', echeances: -1 }), TODAY)).toMatchObject({
      advice: null,
      deadlineCount: null,
    });
    expect(parseWeekLoad(weekFile({ conseil: 3, echeances: 1.5 }), TODAY)).toMatchObject({
      advice: null,
      deadlineCount: null,
    });
    expect(parseWeekLoad(weekFile({ conseil: undefined, echeances: 0 }), TODAY)).toMatchObject({
      advice: null,
      deadlineCount: 0,
    });
  });

  it('drops a day without an ISO date and sorts the others by date', () => {
    const week = parseWeekLoad(
      weekFile({
        jours: [
          { ...MONDAY, date: '2026-12-09' },
          { ...MONDAY, date: 'mercredi' },
          { ...MONDAY, date: undefined },
          'lundi',
          MONDAY,
          { ...MONDAY, date: '2026-12-08' },
        ],
      }),
      TODAY,
    );
    expect(week?.days.map((day) => day.date)).toStrictEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
    ]);
  });

  it('reads meeting hours that are not a number, or negative, as zero', () => {
    const week = parseWeekLoad(
      weekFile({
        jours: [
          { ...MONDAY, date: '2026-12-07', heures_reunion: '5' },
          { ...MONDAY, date: '2026-12-08', heures_reunion: -2 },
          { ...MONDAY, date: '2026-12-09', heures_reunion: undefined },
          { ...MONDAY, date: '2026-12-10', heures_reunion: 0 },
        ],
      }),
      TODAY,
    );
    expect(week?.days.map((day) => day.meetingHours)).toStrictEqual([0, 0, 0, 0]);
  });

  it('reads hours to confirm that are not a number, or negative, as zero', () => {
    const week = parseWeekLoad(
      weekFile({
        jours: [
          { ...MONDAY, date: '2026-12-07', heures_a_confirmer: 1.5 },
          { ...MONDAY, date: '2026-12-08', heures_a_confirmer: '1' },
          { ...MONDAY, date: '2026-12-09', heures_a_confirmer: -1 },
          { ...MONDAY, date: '2026-12-10', heures_a_confirmer: undefined },
          { ...MONDAY, date: '2026-12-11', heures_a_confirmer: 0 },
        ],
      }),
      TODAY,
    );
    expect(week?.days.map((day) => day.hoursToConfirm)).toStrictEqual([1.5, 0, 0, 0, 0]);
  });

  it.each([
    ['reunion', 'meeting'],
    ['bloc', 'block'],
    ['solo', null],
    [1, null],
    [null, null],
  ])('reads the evening type %s as %s', (soireeType, eveningKind) => {
    const week = parseWeekLoad(
      weekFile({ jours: [{ ...MONDAY, soiree_type: soireeType }] }),
      TODAY,
    );
    expect(week?.days[0]?.eveningKind).toBe(eveningKind);
  });

  it('reads a missing evening type as none', () => {
    const { soiree_type: _omitted, ...untypedMonday } = MONDAY;
    const week = parseWeekLoad(weekFile({ jours: [untypedMonday] }), TODAY);
    expect(week?.days[0]?.eveningKind).toBeNull();
  });

  it('reads an unknown load as none, and an empty evening or sport as none', () => {
    const week = parseWeekLoad(
      weekFile({
        jours: [
          { ...MONDAY, date: '2026-12-07', charge: 'vert', soiree: '', sport: 'Course 18:00' },
          { ...MONDAY, date: '2026-12-08', charge: 'rouge', soiree: 2, sport: '' },
          { ...MONDAY, date: '2026-12-09', charge: 'jaune', soiree: undefined, sport: 7 },
          { ...MONDAY, date: '2026-12-10', charge: undefined },
        ],
      }),
      TODAY,
    );
    expect(week?.days.map(({ load, evening, sport }) => ({ load, evening, sport }))).toStrictEqual([
      { load: 'green', evening: null, sport: 'Course 18:00' },
      { load: 'red', evening: null, sport: null },
      { load: null, evening: null, sport: null },
      { load: null, evening: 'Dîner chez des amis', sport: null },
    ]);
  });

  it('reads a missing list of days as empty', () => {
    expect(parseWeekLoad(weekFile({ jours: 'lundi' }), TODAY)?.days).toStrictEqual([]);
  });
});
