// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { putStoredDeckLineEvents } from '@/personal-deck/deck-line-event-store.adapter';
import { putStoredReviewEvents } from '@/review/review-event-store.adapter';
import { buildReviewEvent, PHONE } from '@/review/review.test-utils';
import {
  buildShortDocument,
  openApplication,
  playLineMoves,
  playMove,
  pressButton,
  readCount,
  readLineEnd,
  selectDecksRow,
  stubBoardGeometry,
  stubDecksFetch,
} from './trainer-page.test-utils';

const NOW = Date.parse('2026-12-21T12:00:00.000Z');
const A_MONTH_AGO = '2026-11-21T12:00:00.000Z';

const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  addBreadcrumb: vi.fn(),
  captureException: vi.fn(),
  browserTracingIntegration: vi.fn(),
}));

vi.mock('@sentry/react', () => sentry);

function countBreadcrumbs(name: string): number {
  return sentry.addBreadcrumb.mock.calls.filter((call) => JSON.stringify(call).includes(name))
    .length;
}

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  window.localStorage.clear();
  const factory = new IDBFactory();
  const document = buildShortDocument({ hasTrap: true });
  stubDecksFetch(document);
  vi.stubGlobal('indexedDB', factory);
  stubBoardGeometry();
  const learnedCards = document.decks.flatMap((deck) => deck.cards.slice(0, 2));
  await putStoredReviewEvents(
    factory,
    learnedCards.map((card, index) => buildReviewEvent(index + 1, card.cardId, A_MONTH_AGO)),
  );
  await putStoredDeckLineEvents(factory, [
    {
      id: 'cccccccc-cccc-4ccc-8ccc-000000000001',
      kind: 'line-added',
      side: 'white',
      movesUci: ['e2e4', 'e7e5', 'b1c3'],
      openingName: 'Vienna Game',
      occurredAt: '2026-12-20T12:00:00.000Z',
      calendarDay: '2026-12-20',
      deviceId: PHONE,
      receivedAt: null,
    },
  ]);
  await openApplication();
});

// @FollowsBlueprint test-scenario-e2e
it('plays the due line whole, then the line added yesterday, then the trap, and sums them up', async () => {
  await selectDecksRow();
  expect(readCount('lines')).toBe('2');
  expect(readCount('card')).toBe('1');
  await pressButton('Start');
  expect(screen.getByRole('heading', { name: 'Main line' })).toBeTruthy();
  expect(screen.getByText('Albin Countergambit')).toBeTruthy();
  expect(screen.getByText('From memory · 1/2')).toBeTruthy();
  await playLineMoves(['d7d5', 'g8f6', 'e7e5', 'e7e5']);
  expect(readLineEnd()).toBe('You knew 1 of 2 moves');
  await pressButton('Next');

  expect(screen.getByRole('heading', { name: 'Vienna Game' })).toBeTruthy();
  expect(screen.getByText('My lines')).toBeTruthy();
  expect(screen.getByText('Guided · 1/2')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
  await playLineMoves(['e2e4', 'b1c3', 'e2e4', 'b1c3']);
  expect(readLineEnd()).toBe('You knew 2 of 2 movesLine learned');
  await pressButton('Next');

  expect(screen.getByRole('heading', { name: 'Albin Countergambit · 1/1' })).toBeTruthy();
  await screen.findByText('Punish it');
  playMove('e5d3');
  await screen.findByText('Punish it');
  playMove('g4d1');
  await pressButton('Next');

  expect(await screen.findByRole('heading', { name: 'Session complete' })).toBeTruthy();
  expect(screen.getByText('4 of 5 recalled on the first try (80%)')).toBeTruthy();
  expect(screen.getByText('1 line and 0 cards due tomorrow')).toBeTruthy();
  expect(countBreadcrumbs('review_session_started')).toBe(1);
  expect(countBreadcrumbs('review_session_completed')).toBe(1);
  expect(countBreadcrumbs('line_learned')).toBe(1);
  await pressButton('Done');
  expect(screen.getByRole('heading', { name: "Today's missions" })).toBeTruthy();
});
