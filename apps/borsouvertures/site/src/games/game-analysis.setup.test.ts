import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, expect, it, vi } from 'vitest';
import { recordProductEvent } from '@/observability/error-reporting.adapter';
import { setPlayerName } from '@/state/appState';
import { stubDecksFetch } from '@/routes/trainer-page.test-utils';
import { analyseGame } from './game-analysis.setup';
import { readGameAnalyses } from './game-analyses.store';
import { buildPlayedGame } from './games.test-utils';
import { keepPlayedGames } from './played-games.store';

vi.mock('@/observability/error-reporting.adapter', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  recordProductEvent: vi.fn(),
}));

vi.mock('@/opponent/stockfish-client.setup', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  gameAnalysisStockfishClient: {
    stop: vi.fn(),
    searchPosition: () => Promise.resolve(['info depth 10 score cp 0 pv a2a3', 'bestmove a2a3']),
  },
}));

beforeAll(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  stubDecksFetch([]);
});

// @FollowsBlueprint test-pure-unit
it('keeps the analysis of a game, then counts its blunders and its misses for the product', async () => {
  setPlayerName('chesscom', 'invented-reader');
  await keepPlayedGames('invented-reader', [buildPlayedGame()]);
  await analyseGame('chesscom-live-1001');
  expect(readGameAnalyses().map(({ id }) => id)).toEqual(['chesscom-live-1001']);
  expect(recordProductEvent).toHaveBeenCalledExactlyOnceWith({
    name: 'game_analysed',
    blunderCount: 0,
    missCount: 0,
  });
});
