import { describe, expect, it } from 'vitest';
import { parseBirthdays } from './birthdays.core';

const TITLE_FIELD = 'titre';
const GENERATED_AT = '2026-10-08T03:03:00+02:00';

function birthdaysFile(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    genere: GENERATED_AT,
    anniversaires: [
      {
        page: 'second-brain/personnes/claire',
        [TITLE_FIELD]: 'Claire',
        date: '2026-10-08',
        dans_jours: 0,
        age: 34,
      },
      {
        page: 'second-brain/personnes/denis',
        [TITLE_FIELD]: 'Denis',
        date: '2026-10-20T00:00:00+02:00',
        dans_jours: 12,
        age: null,
      },
    ],
    ...overrides,
  });
}

describe('parseBirthdays', () => {
  it('reads the birthdays on the day the state was written', () => {
    expect(parseBirthdays(birthdaysFile(), '2026-10-08')).toStrictEqual({
      generatedAt: GENERATED_AT,
      birthdays: [
        {
          page: 'second-brain/personnes/claire',
          title: 'Claire',
          date: '2026-10-08',
          daysUntil: 0,
          age: 34,
        },
        {
          page: 'second-brain/personnes/denis',
          title: 'Denis',
          date: '2026-10-20',
          daysUntil: 12,
          age: null,
        },
      ],
    });
  });

  it('moves the counts to today when the state dates from an earlier day, dropping past birthdays', () => {
    expect(parseBirthdays(birthdaysFile(), '2026-10-10').birthdays).toStrictEqual([
      {
        page: 'second-brain/personnes/denis',
        title: 'Denis',
        date: '2026-10-20',
        daysUntil: 10,
        age: null,
      },
    ]);
  });

  it('never counts backwards when the state looks written after today', () => {
    const digest = parseBirthdays(birthdaysFile(), '2026-10-07');
    expect(digest.birthdays.map((birthday) => birthday.daysUntil)).toEqual([0, 12]);
  });

  it('keeps the counts as written when the generation date is not a real day', () => {
    const digest = parseBirthdays(birthdaysFile({ genere: '2026-13-45T00:00:00Z' }), '2026-10-10');
    expect(digest.birthdays.map((birthday) => birthday.daysUntil)).toEqual([0, 12]);
  });

  it('skips the entries it cannot read and accepts a missing list', () => {
    const digest = parseBirthdays(
      birthdaysFile({
        anniversaires: [{ page: 'y', [TITLE_FIELD]: 'Y', date: 'bientôt', dans_jours: 2 }, 'texte'],
      }),
      '2026-10-08',
    );
    expect(digest).toStrictEqual({ generatedAt: GENERATED_AT, birthdays: [] });
    expect(parseBirthdays(JSON.stringify({ genere: GENERATED_AT }), '2026-10-08')).toStrictEqual({
      generatedAt: GENERATED_AT,
      birthdays: [],
    });
  });

  it('answers nothing to show for a missing, unreadable or undated state', () => {
    const empty = { generatedAt: null, birthdays: [] };
    expect(parseBirthdays(null, '2026-10-08')).toStrictEqual(empty);
    expect(parseBirthdays('{', '2026-10-08')).toStrictEqual(empty);
    expect(parseBirthdays(birthdaysFile({ genere: 'hier' }), '2026-10-08')).toStrictEqual(empty);
  });
});
