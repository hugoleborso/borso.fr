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
import { appendReviewEvent, readReviewLogRequest } from '@/review/review-log.store';
import { buildReviewEvent } from '@/review/review.test-utils';
import { stubBoardGeometry, stubDecksFetch } from '@/routes/trainer-page.test-utils';
import { setPlayerName } from '@/state/appState';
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
      readReviewLogRequest(),
      readOpeningIndexRequest(),
    ]);
  });
}

beforeAll(async () => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  stubDecksFetch([]);
  stubBoardGeometry();
  setPlayerName('chesscom', 'invented-reader');
  await keepPlayedGames('invented-reader', [
    buildPlayedGame(),
    buildPlayedGame({ id: GRUNFELD_ID, movesUci: GRUNFELD_EXCHANGE_UCI }),
    buildPlayedGame({ id: 'chesscom-live-1003', movesUci: GRUNFELD_EXCHANGE_UCI.slice(0, 6) }),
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
  expect(
    screen.getByRole('link', { name: /See the game on Chess\.com/ }).getAttribute('href'),
  ).toBe('https://www.chess.com/game/live/1001');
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

  const blunder = screen.getByRole('button', { name: /3\.\.\. Nf6/ });
  expect(blunder.textContent).toContain('Better: g6');
  expect(blunder.textContent).toContain('The game was almost lost.');
  expect(blunder.textContent).toContain('To replay');
  await userEvent.click(blunder);
  expect(blunder.getAttribute('aria-pressed')).toBe('true');
  screen.getByText('5/7');
  screen.getByText('3. Qh5');

  await userEvent.click(screen.getByRole('button', { name: 'Replay my blunders' }));
  screen.getByText(`{"kind":"training-session","skill":"blunders","gameId":"${GAME_ID}"}`);
});

it('marks a blunder replayed once its move was found', async () => {
  await keepGameAnalyses([buildAnalysis()]);
  appendReviewEvent(buildReviewEvent(1, `blunder:${GAME_ID}-5`, '2026-12-12T08:00:00.000Z'));
  await showGame(GAME_ID);
  expect(screen.getByRole('button', { name: /3\.\.\. Nf6/ }).textContent).toContain('Replayed');
});

it('names the opening above the board, and its whole variation under the arrows', async () => {
  await showGame(GRUNFELD_ID);
  const arrow = screen.getByRole('button', { name: 'Next move' });
  const opening = screen.getByText('Grünfeld Defense');
  const variation = screen.getByText('Grünfeld Defense: Exchange Variation');
  expect(opening.compareDocumentPosition(arrow)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(arrow.compareDocumentPosition(variation)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});

it('writes the name once when the game follows no variation', async () => {
  await showGame('chesscom-live-1003');
  expect(screen.getAllByText('Grünfeld Defense')).toHaveLength(1);
});
