import { expect, it } from 'vitest';
import english from '@/i18n/en.json';
import french from '@/i18n/fr.json';
import { listTranslationKeys } from '@/i18n/i18n.utils';
import * as labels from './game-labels.core';

const KEYS = Object.values(labels).flatMap((table) =>
  Object.values(table).filter((key) => key !== null),
);

// @FollowsBlueprint test-pure-unit
it.each([
  ['English', english],
  ['French', french],
])('has a sentence in %s for every label of the two game screens', (_language, catalogue) => {
  const known = new Set(
    listTranslationKeys(catalogue).map((key) => key.replace(/_(?:one|other)$/, '')),
  );
  expect(KEYS).toHaveLength(49);
  expect(KEYS.filter((key) => !known.has(key))).toEqual([]);
});

it('says nothing before an import starts', () => {
  expect(labels.IMPORT_MESSAGE_KEY_BY_MESSAGE.none).toBeNull();
});
