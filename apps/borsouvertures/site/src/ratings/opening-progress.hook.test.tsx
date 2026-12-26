// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { Suspense } from 'react';
import { beforeAll, expect, it, vi } from 'vitest';
import { keepPlayedGames, readPlayedGamesRequest } from '@/games/played-games.store';
import { readReviewLogRequest } from '@/review/review-log.store';
import { stubDecksFetch } from '@/routes/trainer-page.test-utils';
import { setPlayerName } from '@/state/appState';
import { readOpeningIndexRequest } from './opening-index.setup';
import { useOpeningProgress } from './opening-progress.hook';
import { buildPlayedGame } from './played-game.test-utils';

const PLAYER_NAME = 'invented-reader';
const ITALIAN_MOVES = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'];
const KNIGHTS_OUT_AND_BACK = ['g8f6', 'f3g1', 'f6g8', 'g1f3'];
const ITALIAN_GAME_MOVES = [
  ...ITALIAN_MOVES,
  ...Array.from({ length: 4 }, () => KNIGHTS_OUT_AND_BACK).flat(),
];

beforeAll(async () => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  stubDecksFetch([]);
  setPlayerName('chesscom', PLAYER_NAME);
  await Promise.all([readPlayedGamesRequest(), readReviewLogRequest()]);
});

async function renderOpeningProgress() {
  return await act(async () => {
    const rendered = renderHook(() => useOpeningProgress('all'), { wrapper: Suspense });
    await Promise.resolve();
    return rendered;
  });
}

// @FollowsBlueprint test-component-render
it('downloads no opening while there is no game to name', async () => {
  const { result, unmount } = await renderOpeningProgress();
  expect(result.current.rows).toEqual([]);
  expect(fetch).not.toHaveBeenCalled();
  unmount();
});

it('names the opening of a game imported while the screen is open', async () => {
  await keepPlayedGames(PLAYER_NAME, [buildPlayedGame('knights')]);
  await readOpeningIndexRequest(true);
  const { result } = await renderOpeningProgress();
  expect(result.current.games.games).toBe(1);
  expect(result.current.rows.map((row) => row.openingName)).toEqual(['Zukertort Opening']);

  await act(async () => {
    await keepPlayedGames(PLAYER_NAME, [
      buildPlayedGame('italian', { movesUci: ITALIAN_GAME_MOVES }),
    ]);
  });
  expect(result.current.games.games).toBe(2);
  expect(result.current.rows.map((row) => row.openingName)).toContain('Italian Game');
});
