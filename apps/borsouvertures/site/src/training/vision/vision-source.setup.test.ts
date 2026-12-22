import { expect, it, vi } from 'vitest';
import { listUntranslatedTexts } from '@/training/openings/training-texts.test-utils';
import { readVisionSourceRequest } from './vision-source.setup';

it('lists every drill once, with every text written in both languages', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
  const source = await readVisionSourceRequest();
  const cards = source.listCards();
  expect(source.listCards()).toBe(cards);
  expect(cards).toHaveLength(694);
  expect(new Set(cards.map(({ cardId }) => cardId)).size).toBe(694);
  expect(listUntranslatedTexts(cards)).toEqual([]);
});
