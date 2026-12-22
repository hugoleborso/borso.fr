import { describe, expect, it } from 'vitest';

const FRENCH_FOLDER = './fr/';
const ENGLISH_FOLDER = './en/';

const catalogueByPath = import.meta.glob<unknown>('./*/*.json', {
  eager: true,
  import: 'default',
});

function listKeys(value: unknown, prefix = ''): readonly string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    listKeys(child, prefix === '' ? key : `${prefix}.${key}`),
  );
}

function listNamespaces(folder: string): readonly string[] {
  return Object.keys(catalogueByPath)
    .filter((path) => path.startsWith(folder))
    .map((path) => path.slice(folder.length))
    .toSorted();
}

const frenchNamespaces = listNamespaces(FRENCH_FOLDER);

// @FollowsBlueprint test-i18n-parity
describe('the French and English catalogues', () => {
  it('hold the same namespace files', () => {
    expect(frenchNamespaces.length).toBeGreaterThan(0);
    expect(listNamespaces(ENGLISH_FOLDER)).toEqual(frenchNamespaces);
  });

  it.each(frenchNamespaces)('carry exactly the same keys in %s', (namespace) => {
    const french = catalogueByPath[`${FRENCH_FOLDER}${namespace}`];
    const english = catalogueByPath[`${ENGLISH_FOLDER}${namespace}`];
    expect(listKeys(english).toSorted()).toEqual(listKeys(french).toSorted());
  });
});
