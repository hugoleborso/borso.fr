import { expect, it, vi } from 'vitest';
import { listUntranslatedTexts } from '@/training/openings/training-texts.test-utils';
import type { LocalizedText, TrainingCard } from '@/training/training-card.types';
import { readVisionSourceRequest } from './vision-source.setup';

const LANGUAGES = ['en', 'fr'] as const;

function listAnswers(card: TrainingCard): LocalizedText[] {
  return card.steps.flatMap((step) => {
    if (step.kind === 'moves') return [];
    if (step.kind === 'squares')
      return step.answerSquares.map((square) => ({ en: square, fr: square }));
    return step.choices
      .filter(({ id }) => id === step.answerId)
      .map(({ label }) =>
        label.kind === 'content' ? label.text : { en: label.key, fr: label.key },
      );
  });
}

function listWrittenMoves(card: TrainingCard): LocalizedText[] {
  return card.steps
    .filter((step) => step.kind !== 'moves')
    .map(({ hiddenMoves }) => hiddenMoves?.text)
    .filter((text) => text !== undefined);
}

it('lists every drill once, with every text written in both languages', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
  const source = await readVisionSourceRequest();
  const cards = source.listCards();
  expect(source.listCards()).toBe(cards);
  expect(cards).toHaveLength(666);
  expect(new Set(cards.map(({ cardId }) => cardId)).size).toBe(666);
  expect(listUntranslatedTexts(cards)).toEqual([]);
});

it('never writes the whole answer of a question in the moves it gives', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
  const { listCards } = await readVisionSourceRequest();
  const asked = listCards().filter((card) => listWrittenMoves(card).length > 0);
  const givenAway = asked.filter((card) =>
    LANGUAGES.some((language) =>
      listWrittenMoves(card).some((moves) =>
        listAnswers(card).every((answer) => moves[language].includes(answer[language])),
      ),
    ),
  );
  expect(asked).toHaveLength(102);
  expect(givenAway.map(({ cardId }) => cardId)).toEqual([]);
});
