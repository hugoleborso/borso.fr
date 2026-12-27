import { describe, expect, it } from 'vitest';
import { STORED_PROFILE_FIELDS } from '../components/organisms/shotgun-card.core';
import { i18next } from '../i18n/i18n';
import { SUPPORTED_LANGUAGES } from '../i18n/i18n.utils';
import { ApiError } from './api-error';
import { describeStoredValues, readStoredValues } from './stored-values.utils';

interface Stored {
  readonly name: string | null;
  readonly city: string;
}

const FIELDS = [
  { field: 'name', labelKey: 'admin.setup.name', read: (stored: Stored) => stored.name },
  {
    field: 'city',
    labelKey: 'admin.setup.slug',
    read: (stored: Stored, locale: string) => `${stored.city} ${locale}`,
  },
] as const;

function readName(name: string): string | undefined {
  return readStoredValues(FIELDS, ['name'], { name, city: '' }, 'fr')[0]?.value;
}

function refuse(fields: readonly string[]): ApiError {
  return new ApiError(409, { error: 'change-conflict', fields });
}

// @FollowsBlueprint test-pure-unit
describe('readStoredValues', () => {
  it('reads the asked fields alone, in the language of the page', () => {
    expect(readStoredValues(FIELDS, ['city'], { name: 'A', city: 'Lépin' }, 'fr')).toEqual([
      { labelKey: 'admin.setup.slug', value: 'Lépin fr' },
    ]);
  });

  it('shows a dash for an empty value', () => {
    for (const name of [null, '']) {
      expect(readStoredValues(FIELDS, ['name'], { name, city: '' }, 'fr')[0]?.value).toBe('—');
    }
  });

  it('cuts a value over 20 characters', () => {
    expect(readName('a'.repeat(20))).toBe('a'.repeat(20));
    expect(readName('a'.repeat(21))).toBe(`${'a'.repeat(20)}…`);
  });

  it('never cuts an emoji in half', () => {
    expect(readName(`${'a'.repeat(19)}🏃 du lac`)).toBe(`${'a'.repeat(19)}…`);
    expect(readName(`${'a'.repeat(18)}🏃 du lac`)).toBe(`${'a'.repeat(18)}🏃…`);
  });

  it.each(['👨‍👩‍👧‍👦', '🇫🇷'])('keeps %s whole or leaves it out', (character) => {
    const before = 'a'.repeat(20 - character.length);
    expect(readName(`${before}${character} du lac`)).toBe(`${before}${character}…`);
    expect(readName(`${before}a${character} du lac`)).toBe(`${before}a…`);
  });
});

describe('describeStoredValues', () => {
  const stored = { name: 'Lépin', city: 'Aiguebelette' };

  it('puts the value changed meanwhile behind the label of its field', async () => {
    await i18next.changeLanguage('fr');
    expect(describeStoredValues(i18next, FIELDS, { stored, refusal: refuse(['city']) })).toBe(
      'Slug : Aiguebelette fr',
    );
  });

  it.each([
    ['fr', 'Date de naissance et 1 autre', 'Date de naissance et 4 autres'],
    ['en', 'Date of birth and 1 other', 'Date of birth and 4 others'],
  ])('names the first of several fields and counts the others in %s', async (locale, two, five) => {
    await i18next.changeLanguage(locale);
    const describe = (fields: readonly string[]) =>
      describeStoredValues(
        i18next,
        STORED_PROFILE_FIELDS.map((field) => ({ ...field, read: () => 'x' })),
        { stored: null, refusal: refuse(fields) },
      );
    expect(describe(['phone', 'birthDate'])).toBe(two);
    expect(describe(STORED_PROFILE_FIELDS.map(({ field }) => field))).toBe(five);
  });

  it('says nothing for a change that was saved', () => {
    expect(describeStoredValues(i18next, FIELDS, { stored, refusal: null })).toBe('');
  });
});

const COLUMNS_AT_375_PIXELS = 50;
const LONGEST_NAME = 120;

function countLines(sentence: string): number {
  let lines = 1;
  let column = 0;
  for (const word of sentence.split(' ')) {
    const end = column === 0 ? word.length : column + 1 + word.length;
    const isWrapped = end > COLUMNS_AT_375_PIXELS;
    lines += isWrapped ? 1 : 0;
    column = isWrapped ? word.length : end;
  }
  return lines;
}

function listLongValues(): readonly string[] {
  return Array.from({ length: LONGEST_NAME }, (_, index) =>
    `${'W'.repeat(index + 1)} `.repeat(LONGEST_NAME).slice(0, LONGEST_NAME).trim(),
  );
}

describe('the sentence of a refused change', () => {
  it.each(SUPPORTED_LANGUAGES)(
    'holds in two lines at 375 pixels in %s, whatever was refused',
    async (locale) => {
      await i18next.changeLanguage(locale);
      const names = STORED_PROFILE_FIELDS.map(({ field }) => field);
      const refusals = names.flatMap((name, index) => [[name], names.slice(index)]);
      const sentences = listLongValues().flatMap((value) =>
        refusals.map((fields) =>
          i18next.t('common.changed-meanwhile', {
            values: describeStoredValues(
              i18next,
              STORED_PROFILE_FIELDS.map((field) => ({ ...field, read: () => value })),
              { stored: null, refusal: refuse(fields) },
            ),
          }),
        ),
      );
      expect(sentences.filter((sentence) => countLines(sentence) > 2)).toEqual([]);
    },
  );
});
