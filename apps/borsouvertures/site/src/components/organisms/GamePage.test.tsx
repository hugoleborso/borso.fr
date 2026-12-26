// @vitest-environment jsdom
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { keepGameAnalyses, readGameAnalysesRequest } from '@/games/game-analyses.store';
import { analyseGame, stopGameAnalysis } from '@/games/game-analysis.setup';
import { replaceAnalysisProgress } from '@/games/game-analysis.store';
import { readGameBookRequest, readOpeningIndexRequest } from '@/games/game-openings.setup';
import {
  BOOK_BLUNDER,
  buildAnalysis,
  buildBlunder,
  buildPlayedGame,
  GRUNFELD_EXCHANGE_UCI,
} from '@/games/games.test-utils';
import { listGameSteps, selectPositionFen } from '@/games/game-page.core';
import { keepPlayedGames, readPlayedGamesRequest } from '@/games/played-games.store';
import openingsDocument from '@/openings/openings.json';
import { buildLine } from '@/openings-lookup/openings.test-utils';
import { appendReviewEvent, readReviewLogRequest } from '@/review/review-log.store';
import { buildReviewEvent } from '@/review/review.test-utils';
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
const GRADED_ID = 'chesscom-live-1005';
const GRUNFELD_ID = 'chesscom-live-1002';
const VIENNA_ID = 'chesscom-live-1003';
const CARO_KANN_ID = 'chesscom-live-1004';
const THREE_BLUNDERS_ID = 'chesscom-live-1006';
const THREE_BLUNDERS_UCI = ['b1a3', 'h7h5', 'a3b1', 'h5h4', 'b1a3', 'h4h3'];
const VIENNA = 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Qf3 Nc6';
const CARO_KANN = 'e4 c6 d4 d5 e5 Bf5 Nf3 e6';

function ScreenKind() {
  return <output>{JSON.stringify(useAppScreen())}</output>;
}

function listArrowMoves(): string[] {
  return [...document.querySelectorAll('marker')].map((marker) =>
    marker.id.replace(/^bors-board-arrowhead-\d+-/, ''),
  );
}

function readRowOfButton(name: string) {
  const row = screen.getByRole('button', { name }).parentElement;
  if (row === null) throw new Error(`${name} is in no row`);
  return within(row);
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
      readGameBookRequest(),
      readReviewLogRequest(),
    ]);
  });
}

beforeAll(async () => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  stubDecksFetch([]);
  const readStubbed = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string) =>
    url === '/openings.json' ? Promise.resolve(Response.json(openingsDocument)) : readStubbed(url),
  );
  stubBoardGeometry();
  setPlayerName('chesscom', 'invented-reader');
  setBoardStyle('nord');
  await keepPlayedGames('invented-reader', [
    buildPlayedGame(),
    buildPlayedGame({ id: GRADED_ID }),
    buildPlayedGame({ id: GRUNFELD_ID, movesUci: GRUNFELD_EXCHANGE_UCI }),
    buildPlayedGame({ id: THREE_BLUNDERS_ID, movesUci: THREE_BLUNDERS_UCI }),
    buildPlayedGame({ id: VIENNA_ID, movesUci: buildLine(['Vienna', VIENNA]).movesUci }),
    buildPlayedGame({ id: CARO_KANN_ID, movesUci: buildLine(['Caro', CARO_KANN]).movesUci }),
  ]);
});

// @FollowsBlueprint test-component-render
it('says a game is not on this device, and leads back to the list', async () => {
  await showGame('chesscom-live-404');
  screen.getByText('This game is not on this device');
  await userEvent.click(screen.getByRole('button', { name: 'Back to your games' }));
  expect(screen.queryByText('{"kind":"games"}')).not.toBeNull();
});

it('cuts the name of the opponent in the header, never the rating, the facts or the date', async () => {
  await showGame(GAME_ID);
  const header = within(screen.getByRole('banner'));
  const [name] = header.getByRole('heading').querySelectorAll('.truncate');
  expect(name?.textContent).toBe(buildPlayedGame().opponentName);
  expect(document.querySelectorAll('header .truncate')).toHaveLength(1);
  for (const kept of [
    `(${buildPlayedGame().opponentRating})`,
    'Lost · Blitz · 1310',
    'Dec 10, 2026',
  ]) {
    header.getByText(kept);
  }
});

it('leaves the state to its button, and says it to a screen reader, before an analysis', async () => {
  await showGame(GAME_ID);
  const state = screen.getByText('I have not graded the moves of this game yet.');
  expect(state.closest('.sr-only')).not.toBeNull();
  screen.getByRole('button', { name: 'Analyse this game' });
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
  expect(readRowOfButton('Stop').queryByText('Grading the moves...')).not.toBeNull();
  expect(readRowOfButton('Stop').queryByRole('progressbar')).not.toBeNull();
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('25');
  await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
  expect(stopGameAnalysis).toHaveBeenCalledOnce();
  act(() => {
    replaceAnalysisProgress({ ...progress, status: 'failed' });
  });
  expect(readRowOfButton('Try again').queryByText(/^The analysis failed/)).not.toBeNull();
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
  expect(screen.getByRole('button', { name: 'Previous blunder or miss' })).toHaveProperty(
    'disabled',
    true,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Next blunder or miss' }));
  screen.getByText('5/7');
  screen.getByText('3. Qh5');
  screen.getByText('You played 3... Nf6');
  expect(listArrowMoves()).toEqual([]);
  act(() => {
    appendReviewEvent(
      buildReviewEvent(1, `blunder:${GAME_ID}-5`, '2026-12-26T08:00:00.000Z', 'missed'),
    );
  });
  screen.getByText('You played 3... Nf6. Better: g6');
  expect(screen.getByRole('button', { name: 'Next blunder or miss' })).toHaveProperty(
    'disabled',
    true,
  );
  expect(listArrowMoves()).toEqual(['g7-g6']);
  expect(document.querySelector('marker polygon')?.getAttribute('fill')).toBe(
    getBoardAppearance('nord').theme.arrow,
  );

  await userEvent.click(screen.getByRole('button', { name: 'Next move' }));
  expect(listArrowMoves()).toEqual([]);
  await userEvent.click(screen.getByRole('button', { name: 'Previous blunder or miss' }));
  screen.getByText('5/7');

  await userEvent.click(screen.getByRole('button', { name: 'Replay my moves' }));
  screen.getByText(`{"kind":"training-session","skill":"blunders","gameId":"${GAME_ID}"}`);
});

const GRADED = buildAnalysis({
  id: GRADED_ID,
  blunders: [buildBlunder({ kind: 'miss' })],
  grades: (['best', 'best', 'great', 'good', 'mistake', 'miss', 'great'] as const).map((grade) => ({
    grade,
    loss: 0,
  })),
});

it('offers the grades of a game analysed before them, beside its replay', async () => {
  await keepGameAnalyses([buildAnalysis()]);
  await showGame(GAME_ID);
  await userEvent.click(screen.getByRole('button', { name: 'Next move' }));
  screen.getByText('1/7');
  expect(screen.queryByRole('img', { name: /Book|Best/ })).toBeNull();
  screen.getByRole('button', { name: 'Replay my moves' });
  vi.mocked(analyseGame).mockClear();
  await userEvent.click(screen.getByRole('button', { name: 'Grade the moves' }));
  expect(analyseGame).toHaveBeenCalledExactlyOnceWith(GAME_ID);
});

it('names the grade of the move on the board, and counts his own moves by grade', async () => {
  await keepGameAnalyses([GRADED]);
  await showGame(GRADED_ID);
  expect(screen.queryByRole('button', { name: 'Grade the moves' })).toBeNull();
  expect(screen.queryByRole('button', { name: /^(Great|Brilliant|Blunder):/ })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Next move' }));
  screen.getByText('Book · 1/7');
  await userEvent.click(screen.getByRole('button', { name: 'Miss: 1' }));
  screen.getByText('Miss · 6/7');
  screen.getByRole('img', { name: 'Miss' });
});

it('stops at a miss with the jump buttons, and opens its replay', async () => {
  await keepGameAnalyses([GRADED]);
  await showGame(GRADED_ID);
  await userEvent.click(screen.getByRole('button', { name: 'Next blunder or miss' }));
  screen.getByText('Book · 5/7');
  screen.getByText('You played 3... Nf6');
  await userEvent.click(screen.getByRole('button', { name: 'Replay my moves' }));
  expect(
    screen.queryByText(`{"kind":"training-session","skill":"blunders","gameId":"${GRADED_ID}"}`),
  ).not.toBeNull();
});

it('walks the blunders one by one as their count is tapped, and keeps the counts', async () => {
  const steps = listGameSteps(THREE_BLUNDERS_UCI);
  const blunders = [1, 3, 5].map((ply) =>
    buildBlunder({
      ply,
      fen: selectPositionFen(steps, ply),
      playedUci: String(THREE_BLUNDERS_UCI[ply]),
      bestUci: 'e7e5',
    }),
  );
  const grades = THREE_BLUNDERS_UCI.map(() => ({ grade: 'best', loss: 0 }) as const);
  await keepGameAnalyses([buildAnalysis({ id: THREE_BLUNDERS_ID, blunders, grades })]);
  await showGame(THREE_BLUNDERS_ID);
  for (const position of [2, 4, 6, 2]) {
    await userEvent.click(screen.getByRole('button', { name: 'Blunder: 3' }));
    expect(screen.queryByText(`Blunder · ${position}/6`)).not.toBeNull();
    expect(screen.queryByRole('img', { name: 'Blunder' })).not.toBeNull();
  }
});

it('keeps the blunder the book holds in a game analysed before the grades', async () => {
  await keepGameAnalyses([buildAnalysis({ id: GRUNFELD_ID, blunders: [BOOK_BLUNDER] })]);
  await showGame(GRUNFELD_ID);
  expect(screen.getByRole('button', { name: 'Replay my moves' })).toBeTruthy();
});

it('takes a blunder the book holds for a book move, still replayed once answered', async () => {
  const grades = GRUNFELD_EXCHANGE_UCI.map(() => ({ grade: 'best', loss: 0 }) as const);
  await keepGameAnalyses([buildAnalysis({ id: GRUNFELD_ID, blunders: [BOOK_BLUNDER], grades })]);
  await showGame(GRUNFELD_ID);
  for (let step = 0; step < 6; step += 1) {
    await userEvent.click(screen.getByRole('button', { name: 'Next move' }));
  }
  screen.getByText('Book · 6/8');
  expect(screen.queryByRole('button', { name: /blunder/i })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Replay my moves' })).toBeNull();
  act(() => {
    appendReviewEvent(buildReviewEvent(77, `blunder:${GRUNFELD_ID}-5`, '2026-12-12T08:00:00.000Z'));
  });
  screen.getByRole('button', { name: 'Replay my moves' });
  expect(screen.queryByRole('button', { name: /blunder/i })).toBeNull();
});

it('shows the better move of a book blunder he answered before the grades', async () => {
  await keepGameAnalyses([buildAnalysis({ id: GRUNFELD_ID, blunders: [BOOK_BLUNDER] })]);
  await showGame(GRUNFELD_ID);
  for (let step = 0; step < 5; step += 1) {
    await userEvent.click(screen.getByRole('button', { name: 'Next move' }));
  }
  expect(listArrowMoves()).toContain(
    `${BOOK_BLUNDER.bestUci.slice(0, 2)}-${BOOK_BLUNDER.bestUci.slice(2)}`,
  );
});

it('writes the whole name of an opening the app does not train', async () => {
  await showGame(GRUNFELD_ID);
  expect(screen.queryByText('Grünfeld Defense: Exchange Variation')).not.toBeNull();
});

it('says who left the book, and leads to the position with the moves that stayed in it', async () => {
  await showGame(VIENNA_ID);
  await userEvent.click(screen.getByRole('button', { name: 'You left the book: 5...\u00A0Nc6' }));
  screen.getByText('9/10');
  screen.getByText('In the book: 5... f5');
  expect(listArrowMoves()).toEqual(['f7-f5']);
});

it('says where the book ends, and names no move', async () => {
  await showGame(CARO_KANN_ID);
  await userEvent.click(screen.getByRole('button', { name: 'The book ends at 4.\u00A0Nf3' }));
  screen.getByText('7/8');
  expect(screen.queryByText(/In the book/)).toBeNull();
  expect(listArrowMoves()).toEqual([]);
});
