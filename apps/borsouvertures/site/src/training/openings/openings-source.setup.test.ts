import { expect, it, vi } from 'vitest';
import { readOpeningsSourceRequest } from './openings-source.setup';
import { listUntranslatedTexts } from './training-texts.test-utils';

it('lists the whole book once, with every text written in both languages', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
  const source = await readOpeningsSourceRequest();
  expect(source.listCards()).toBe(source.listCards());
  expect(source.listCards()).toHaveLength(2313);
  expect(listUntranslatedTexts(source.listCards())).toEqual([]);
});
