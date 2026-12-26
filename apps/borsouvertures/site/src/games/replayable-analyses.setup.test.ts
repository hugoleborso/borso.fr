import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, expect, it, vi } from 'vitest';
import { appendReviewEvent } from '@/review/review-log.store';
import { buildReviewEvent } from '@/review/review.test-utils';
import { stubDecksFetch } from '@/routes/trainer-page.test-utils';
import { setPlayerName } from '@/state/appState';
import { readBlundersSourceRequest } from './blunder-source.setup';
import { keepGameAnalyses } from './game-analyses.store';
import {
  BOOK_BLUNDER,
  buildAnalysis,
  buildPlayedGame,
  GRUNFELD_EXCHANGE_UCI,
} from './games.test-utils';
import { keepPlayedGames } from './played-games.store';

const CARD_ID = 'blunder:chesscom-live-1001-5';

beforeAll(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  stubDecksFetch([]);
});

// @FollowsBlueprint test-pure-unit
it('offers no card for a blunder the book holds, unless he already answered it', async () => {
  setPlayerName('chesscom', 'invented-reader');
  await keepPlayedGames('invented-reader', [buildPlayedGame({ movesUci: GRUNFELD_EXCHANGE_UCI })]);
  await keepGameAnalyses([buildAnalysis({ blunders: [BOOK_BLUNDER], grades: [] })]);
  expect((await readBlundersSourceRequest(null)).listCards()).toEqual([]);
  appendReviewEvent(buildReviewEvent(1, CARD_ID, '2026-12-12T08:00:00.000Z'));
  const { listCards } = await readBlundersSourceRequest(null);
  expect(listCards().map(({ cardId }) => cardId)).toEqual([CARD_ID]);
});
