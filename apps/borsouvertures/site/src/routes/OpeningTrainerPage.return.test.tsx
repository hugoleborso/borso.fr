// @vitest-environment jsdom
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { readSessionCelebrations } from '@/coach/session-progress.setup';
import { listReviewCards } from '@/decks/card.core';
import { buildExampleDocument, buildNameDeck, EXAMPLE_NAME_CARD } from '@/decks/deck.test-utils';
import { putStoredReviewEvents } from '@/review/review-event-store.adapter';
import { readReviewLog } from '@/review/review-log.store';
import { reviewMachine } from '@/review/review-machine.setup';
import { buildReviewEvent } from '@/review/review.test-utils';
import type { TrainingSource } from '@/training/training-card.types';
import { buildChoiceStep, buildTrainingCard, say } from '@/training/training-machine.test-utils';
import {
  openApplication,
  pressButton,
  stubBoardGeometry,
  stubDecksFetch,
} from './trainer-page.test-utils';

const LOADED_AT = Date.parse('2026-12-21T12:00:00.000Z');
const WORDS_MISSION_COUNT = 8;

const WORD_CARDS = Array.from({ length: WORDS_MISSION_COUNT }, (_unused, index) =>
  buildTrainingCard('word', {
    cardId: `word:w${String(index)}`,
    skill: 'words',
    board: null,
    steps: [buildChoiceStep({ prompt: say(`Word ${String(index)}`) })],
    explanation: say('One piece, two targets.'),
  }),
);

vi.mock('@/training/content/content-sources.setup', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  readWordsSourceRequest: (): Promise<TrainingSource> =>
    Promise.resolve({ listCards: () => WORD_CARDS }),
}));

const EARLIER_ANSWERS = [
  buildReviewEvent(1, 'word:w0', '2026-12-01T12:00:00.000Z'),
  buildReviewEvent(2, EXAMPLE_NAME_CARD.cardId, '2026-12-01T12:00:00.000Z'),
  ...['tactic', 'endgame', 'pattern', 'strategy'].map((kind, index) =>
    buildReviewEvent(index + 3, `${kind}:earlier`, '2026-12-20T12:00:00.000Z'),
  ),
];

function listTodaysAnswers() {
  return readReviewLog()
    .events.filter((event) => event.calendarDay === '2026-12-21')
    .map((event) => event.outcome);
}

function readMission(name: string): string | null {
  const missions = within(screen.getByRole('main'));
  return missions.getByRole('button', { name: new RegExp(`^${name}`) }).textContent;
}

async function answerWord(name: 'Attack' | 'Trade'): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name }));
  await pressButton('Next');
  const goalButton = screen.queryByRole('button', { name: 'Continue' });
  if (goalButton !== null) await userEvent.click(goalButton);
}

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: LOADED_AT });
  const factory = new IDBFactory();
  window.localStorage.clear();
  stubDecksFetch(buildExampleDocument());
  vi.stubGlobal('indexedDB', factory);
  stubBoardGeometry();
  await putStoredReviewEvents(factory, EARLIER_ANSWERS);
});

beforeEach(openApplication);

// @FollowsBlueprint test-component-render
it('moves a mission by one for a card missed then found on its return, and stores one answer', async () => {
  expect(readMission('Name the opening')).toBe('Name the opening0/8');
  act(() => {
    reviewMachine.start({
      cards: listReviewCards([buildNameDeck([EXAMPLE_NAME_CARD])], [EXAMPLE_NAME_CARD.cardId]),
      newCardCount: 0,
    });
    reviewMachine.chooseName('Scotch Game');
    reviewMachine.advance();
  });
  expect(readMission('Name the opening')).toBe('Name the opening0/8');
  act(() => {
    reviewMachine.chooseName('Vienna Game');
  });
  await vi.waitFor(() => {
    expect(readMission('Name the opening')).toBe('Name the opening1/8');
  });
  expect(listTodaysAnswers()).toEqual(['missed']);
});

it('ends the mission of a training session on the card found on its return', async () => {
  const answersBefore = listTodaysAnswers().length;
  expect(readMission('Know the words')).toBe('Know the words0/8');
  await pressButton(/^Know the words/);
  await answerWord('Trade');
  for (let answered = 1; answered < WORDS_MISSION_COUNT; answered += 1) await answerWord('Attack');
  expect(readSessionCelebrations().map(({ kind }) => kind)).not.toContain('mission-done');
  await answerWord('Attack');
  await vi.waitFor(() => {
    expect(readSessionCelebrations()).toContainEqual({ kind: 'mission-done', count: 1 });
  });
  expect(listTodaysAnswers()).toHaveLength(answersBefore + WORDS_MISSION_COUNT);
  await pressButton('Done');
  await pressButton('Coach');
  expect(readMission('Know the words')).toBe('Know the words8/8');
});
