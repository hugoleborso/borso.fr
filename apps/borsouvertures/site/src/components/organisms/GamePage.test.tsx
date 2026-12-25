// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { keepGameAnalyses, readGameAnalysesRequest } from '@/games/game-analyses.store';
import { analyseGame, stopGameAnalysis } from '@/games/game-analysis.setup';
import { replaceAnalysisProgress } from '@/games/game-analysis.store';
import { readOpeningIndexRequest } from '@/games/game-openings.setup';
import { buildAnalysis, buildPlayedGame } from '@/games/games.test-utils';
import { keepPlayedGames, readPlayedGamesRequest } from '@/games/played-games.store';
import { openScreen, useAppScreen } from '@/navigation/navigation.store';
import { stubBoardGeometry, stubDecksFetch } from '@/routes/trainer-page.test-utils';
import { setBoardStyle, setPlayerName } from '@/state/appState';
import { getBoardAppearance } from '@/theme/boardAppearance';
import { GamePage } from './GamePage';

vi.mock('@/games/game-analysis.setup', () => ({
  analyseGame: vi.fn(() => Promise.resolve()),
  stopGameAnalysis: vi.fn(),
}));

const GAME_ID = 'chesscom-live-1001';
const GRUNFELD_ID = 'chesscom-live-1002';
const GRUNFELD_EXCHANGE_UCI = 'd2d4 g8f6 c2c4 g7g6 b1c3 d7d5 c4d5 f6d5'.split(' ');

function ScreenKind() {
  return <output>{JSON.stringify(useAppScreen())}</output>;
}

function listArrowMoves(): string[] {
  return [...document.querySelectorAll('marker')].map((marker) =>
    marker.id.replace(/^bors-board-arrowhead-\d+-/, ''),
  );
}

async function showGame(gameId: string): Promise<void> {
  await act(async () => {
    openScreen({ kind: 'game', gameId });
    render(
      <>
        <GamePage decks={[]} deckId={null} skill={null} gameId={gameId} />
        <ScreenKind />
      </>,
    );
    await Promise.all([
      readPlayedGamesRequest(),
      readGameAnalysesRequest(),
      readOpeningIndexRequest(),
    ]);
  });
}

beforeAll(async () => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  stubDecksFetch([]);
  stubBoardGeometry();
  setPlayerName('chesscom', 'invented-reader');
  setBoardStyle('nord');
  await keepPlayedGames('invented-reader', [
    buildPlayedGame(),
    buildPlayedGame({ id: GRUNFELD_ID, movesUci: GRUNFELD_EXCHANGE_UCI }),
  ]);
});

// @FollowsBlueprint test-component-render
it('says a game is not on this device, and leads back to the list', async () => {
  await showGame('chesscom-live-404');
  screen.getByText('This game is not on this device');
  await userEvent.click(screen.getByRole('button', { name: 'Back to your games' }));
  expect(screen.queryByText('{"kind":"games"}')).not.toBeNull();
});

it('asks for the analysis of the game, shows it running, stops it and retries it', async () => {
  await showGame(GAME_ID);
  expect(screen.getByRole('link', { name: 'Chess.com' }).getAttribute('href')).toBe(
    'https://www.chess.com/game/live/1001',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Analyse this game' }));
  expect(analyseGame).toHaveBeenCalledExactlyOnceWith(GAME_ID);
  const progress = {
    status: 'running',
    gameId: GAME_ID,
    doneGames: 0,
    totalGames: 1,
    donePositions: 1,
    totalPositions: 4,
  } as const;
  act(() => {
    replaceAnalysisProgress(progress);
  });
  screen.getByText('Looking for your blunders...');
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('25');
  await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
  expect(stopGameAnalysis).toHaveBeenCalledOnce();
  act(() => {
    replaceAnalysisProgress({ ...progress, status: 'failed' });
  });
  screen.getByRole('button', { name: 'Try the analysis again' });
});

it('walks through the moves, jumps to a blunder and opens its replay', async () => {
  await keepGameAnalyses([buildAnalysis()]);
  await showGame(GAME_ID);
  screen.getByText('0/7');
  expect(screen.getByRole('button', { name: 'Previous move' }).hasAttribute('disabled')).toBe(true);
  await userEvent.click(screen.getByRole('button', { name: 'Next move' }));
  screen.getByText('1. e4');

  screen.getByText('1 blunder in this game');
  expect(listArrowMoves()).toEqual([]);
  expect(screen.getByRole('button', { name: 'Previous blunder' })).toHaveProperty('disabled', true);
  await userEvent.click(screen.getByRole('button', { name: 'Next blunder' }));
  screen.getByText('5/7');
  screen.getByText('3. Qh5');
  screen.getByText('You played 3... Nf6. Better: g6');
  expect(screen.getByRole('button', { name: 'Next blunder' })).toHaveProperty('disabled', true);
  expect(listArrowMoves()).toEqual(['g7-g6']);
  expect(document.querySelector('marker polygon')?.getAttribute('fill')).toBe(
    getBoardAppearance('nord').theme.arrow,
  );

  await userEvent.click(screen.getByRole('button', { name: 'Next move' }));
  expect(listArrowMoves()).toEqual([]);
  await userEvent.click(screen.getByRole('button', { name: 'Previous blunder' }));
  screen.getByText('5/7');

  await userEvent.click(screen.getByRole('button', { name: 'Replay my blunders' }));
  screen.getByText(`{"kind":"training-session","skill":"blunders","gameId":"${GAME_ID}"}`);
});

it('writes the whole name of an opening the app does not train', async () => {
  await showGame(GRUNFELD_ID);
  expect(screen.queryByText('Grünfeld Defense: Exchange Variation')).not.toBeNull();
});
