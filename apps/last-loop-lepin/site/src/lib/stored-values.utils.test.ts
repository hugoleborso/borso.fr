import { describe, expect, it } from 'vitest';
import { i18next } from '../i18n/i18n';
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

function readNameOfLength(length: number): string | undefined {
  const stored = { name: 'a'.repeat(length), city: '' };
  return readStoredValues(FIELDS, ['name'], stored, 'fr')[0]?.value;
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

  it('cuts a value over 120 characters', () => {
    expect(readNameOfLength(120)).toBe('a'.repeat(120));
    expect(readNameOfLength(121)).toBe(`${'a'.repeat(120)}…`);
  });
});

describe('describeStoredValues', () => {
  const stored = { name: 'Lépin', city: 'Aiguebelette' };

  it('puts each value changed meanwhile behind the label of its field', async () => {
    await i18next.changeLanguage('fr');
    const refusal = new ApiError(409, { error: 'change-conflict', fields: ['city', 'name'] });
    expect(describeStoredValues(i18next, FIELDS, { stored, refusal })).toBe(
      'Nom : Lépin · Slug : Aiguebelette fr',
    );
  });

  it('says nothing for a change that was saved', () => {
    expect(describeStoredValues(i18next, FIELDS, { stored, refusal: null })).toBe('');
  });
});
