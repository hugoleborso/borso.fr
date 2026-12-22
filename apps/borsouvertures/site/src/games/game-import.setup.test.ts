import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, expect, it, vi } from 'vitest';
import { recordProductEvent } from '@/observability/error-reporting.adapter';
import { setPlayerName } from '@/state/appState';
import { readBlundersSourceRequest } from './blunder-source.setup';
import { keepGameAnalyses } from './game-analyses.store';
import { startGameImport } from './game-import.setup';
import { readImportCursor } from './game-import.store';
import { buildAnalysis, SCHOLAR_MATE_SAN } from './games.test-utils';
import { listStoredGames } from './played-game-store.adapter';
import { readPlayedGames } from './played-games.store';

vi.mock('@/observability/error-reporting.adapter', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  recordProductEvent: vi.fn(),
}));

const SITE_GAME = {
  id: 'inVent01',
  rated: true,
  variant: 'standard',
  speed: 'bullet',
  createdAt: 1_796_925_000_000,
  lastMoveAt: 1_796_925_600_000,
  status: 'mate',
  players: {
    white: { user: { name: 'inventedOpponent' }, rating: 1500 },
    black: { user: { name: 'InventedReader' }, rating: 1520 },
  },
  winner: 'white',
  moves: SCHOLAR_MATE_SAN.join(' '),
};

beforeAll(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => await Promise.resolve(new Response(`${JSON.stringify(SITE_GAME)}\n`))),
  );
});

// @FollowsBlueprint test-pure-unit
it('brings a game from the site to the store, then its blunder to a card', async () => {
  setPlayerName('lichess', ' InventedReader ');
  await startGameImport('lichess');
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(readPlayedGames().map((game) => game.id)).toEqual(['lichess-inVent01']);
  await expect(listStoredGames(indexedDB)).resolves.toHaveLength(1);
  expect(readImportCursor('lichess', 'inventedreader')).toMatchObject({
    isComplete: true,
    newestCreatedAt: 1_796_925_000_000,
  });

  expect(recordProductEvent).toHaveBeenCalledExactlyOnceWith({
    name: 'games_imported',
    site: 'lichess',
    count: 1,
  });

  await keepGameAnalyses([buildAnalysis({ id: 'lichess-inVent01' })]);
  const everyGame = await readBlundersSourceRequest(null);
  expect(everyGame.listCards().map((card) => card.cardId)).toEqual(['blunder:lichess-inVent01-5']);
  const anotherGame = await readBlundersSourceRequest('lichess-another');
  expect(anotherGame.listCards()).toEqual([]);

  setPlayerName('lichess', 'somebody-else');
  expect(readPlayedGames()).toEqual([]);
});
