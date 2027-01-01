// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { keepGameAnalyses, readGameAnalysesRequest } from '@/games/game-analyses.store';
import { analyseNextGames, stopGameAnalysis } from '@/games/game-analysis.setup';
import { replaceAnalysisProgress } from '@/games/game-analysis.store';
import { IDLE_ANALYSIS_PROGRESS } from '@/games/game-analyser.utils';
import { refreshRecentGames, startGameImport, stopGameImport } from '@/games/game-import.setup';
import { replaceImportProgress } from '@/games/game-import.store';
import type { GameImportProgress } from '@/games/game-import.types';
import { readGameBookRequest, readOpeningIndexRequest } from '@/games/game-openings.setup';
import {
  BOOK_BLUNDER,
  buildAnalysis,
  buildPlayedGame,
  GRUNFELD_EXCHANGE_UCI,
} from '@/games/games.test-utils';
import { keepPlayedGames, readPlayedGamesRequest } from '@/games/played-games.store';
import { readDecksRequest } from '@/decks/decks-resource.setup';
import { readDeckLineLogRequest } from '@/personal-deck/deck-line-log.store';
import { useAppScreen } from '@/navigation/navigation.store';
import { readReviewLogRequest } from '@/review/review-log.store';
import { stubDecksFetch } from '@/routes/trainer-page.test-utils';
import { setPlayerName } from '@/state/appState';
import { GamesScreen } from './GamesScreen';

vi.mock('@/games/game-import.setup', () => ({
  startGameImport: vi.fn(() => Promise.resolve()),
  stopGameImport: vi.fn(),
  refreshRecentGames: vi.fn(() => Promise.resolve()),
}));

vi.mock('@/games/game-analysis.setup', () => ({
  analyseNextGames: vi.fn(() => Promise.resolve()),
  stopGameAnalysis: vi.fn(),
}));

const GAME_COUNT = 5000;
const FIRST_GAME_AT = Date.parse('2026-12-10T12:00:00.000Z');
const ONE_HOUR = 3_600_000;

function showProgress(change: Partial<GameImportProgress>): void {
  act(() => {
    replaceImportProgress('chesscom', {
      playerName: 'invented-reader',
      status: 'running',
      gameCount: 0,
      readSteps: 0,
      totalSteps: null,
      canResume: true,
      ...change,
    });
  });
}

function ScreenKind() {
  return <output>{JSON.stringify(useAppScreen())}</output>;
}

async function showGames(): Promise<void> {
  await Promise.all([
    readPlayedGamesRequest(),
    readGameAnalysesRequest(),
    readReviewLogRequest(),
    readOpeningIndexRequest(),
    readGameBookRequest(),
    readDecksRequest(),
    readDeckLineLogRequest(),
  ]);
  await act(() => {
    render(
      <>
        <GamesScreen />
        <ScreenKind />
      </>,
    );
    return Promise.resolve();
  });
}

beforeAll(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  stubDecksFetch([]);
});

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  act(() => {
    replaceAnalysisProgress(IDLE_ANALYSIS_PROGRESS);
  });
});

// @FollowsBlueprint test-component-render
describe('the first visit', () => {
  it('welcomes, keeps the name once typed, and starts the import of that site', async () => {
    await showGames();
    screen.getByText(/^Show me your games/);
    const readImport = () => screen.getByRole('button', { name: 'Import my games' });
    await userEvent.click(readImport());
    expect(startGameImport).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Your name on Chess.com')).toHaveProperty(
      'validity.valueMissing',
      true,
    );
    await userEvent.type(screen.getByLabelText('Your name on Chess.com'), 'invented-reader');
    await userEvent.click(screen.getByRole('button', { name: 'Site to import from' }));
    expect(screen.queryByLabelText('Your name on Chess.com')).toBeNull();
    screen.getByLabelText('Your name on Lichess');
    await userEvent.click(readImport());
    expect(startGameImport).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Site to import from' }));
    const form = screen.getByLabelText('Your name on Chess.com');
    await userEvent.type(form, '{Enter}');
    expect(startGameImport).toHaveBeenCalledExactlyOnceWith('chesscom');
    expect(refreshRecentGames).not.toHaveBeenCalled();
  });

  it.each([
    [{ status: 'running' }, 'Opening the list of your games...'],
    [
      { status: 'running', readSteps: 2, totalSteps: 9 },
      'Month 2 of 9. You can keep training in the meantime.',
    ],
    [
      { status: 'unknown-player' },
      'Chess.com does not know this name. Check the spelling, then try again.',
    ],
    [
      { status: 'refused' },
      'Chess.com asks for a break. What was read is kept. Try again in an hour.',
    ],
    [
      { status: 'offline' },
      'No connection. The import needs the network: reconnect, then try again.',
    ],
    [
      { status: 'unreadable' },
      'Chess.com sent an answer I cannot read. What was read is kept. Try later.',
    ],
    [
      { status: 'imported' },
      'No game under this name. Variants and games against the computer do not count.',
    ],
  ] as const)('says what happened for %o', async (change, sentence) => {
    setPlayerName('chesscom', 'invented-reader');
    await showGames();
    showProgress(change);
    expect(screen.queryByText(sentence)).not.toBeNull();
  });

  it('stops a running import', async () => {
    setPlayerName('chesscom', 'invented-reader');
    await showGames();
    showProgress({ status: 'running' });
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(stopGameImport).toHaveBeenCalledExactlyOnceWith('chesscom');
  });

  it('goes on importing while the other site is shown', async () => {
    setPlayerName('chesscom', 'invented-reader');
    await showGames();
    showProgress({ status: 'running', readSteps: 2, totalSteps: 9 });
    const site = screen.getByRole('button', { name: 'Site to import from' });
    await userEvent.click(site);
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
    showProgress({ status: 'running', readSteps: 3, totalSteps: 9 });
    await userEvent.click(site);
    expect(stopGameImport).not.toHaveBeenCalled();
    screen.getByText('Month 3 of 9. You can keep training in the meantime.');
  });
});

describe('a reader with 5,000 games', () => {
  beforeAll(async () => {
    setPlayerName('chesscom', 'invented-reader');
    await keepPlayedGames(
      'invented-reader',
      Array.from({ length: GAME_COUNT }, (_unused, index) =>
        buildPlayedGame({
          id: `game-${index}`,
          opponentName: `opponent-${index}`,
          endedAt: new Date(FIRST_GAME_AT - index * ONE_HOUR).toISOString(),
          timeClass: index % 2 === 0 ? 'blitz' : 'bullet',
          ...(index === 1 ? { movesUci: GRUNFELD_EXCHANGE_UCI } : {}),
        }),
      ),
    );
    await keepGameAnalyses([
      buildAnalysis({ id: 'game-0' }),
      buildAnalysis({ id: 'game-1', blunders: [BOOK_BLUNDER], grades: [] }),
    ]);
  });

  it('draws the newest ones only, and looks for new games', async () => {
    await showGames();
    const list = await screen.findByRole('list', { name: 'List of your games' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(32);
    expect(rows[0]?.textContent).toContain('opponent-0 (1290)');
    expect(rows[0]?.textContent).toContain('Lost · Blitz · 1310');
    expect(rows[0]?.textContent).toContain('1 blunder to replay');
    expect(rows[1]?.textContent).toContain('Nothing to replay');
    expect(rows[2]?.textContent).toContain('Not analysed');
    expect(rows[0]?.getAttribute('aria-setsize')).toBe('5000');
    expect(refreshRecentGames).toHaveBeenCalledOnce();
  });

  it('cuts a long name, never the rating, the result or the time control', async () => {
    await showGames();
    expect(screen.getByText('opponent-0').className).toBe('truncate');
    expect(screen.getAllByText('(1290)')[0]?.className).toContain('shrink-0');
    expect(
      screen.getByText('opponent-0').closest('li')?.querySelectorAll('.truncate'),
    ).toHaveLength(2);
    expect(screen.getAllByText('Lost · Blitz · 1310')[0]?.className).not.toContain('truncate');
  });

  it('opens a game, and finds the filter again on the way back', async () => {
    await showGames();
    await userEvent.selectOptions(screen.getByLabelText('Time control'), 'Bullet (2,500)');
    expect(screen.getAllByRole('listitem')[0]?.textContent).toContain('opponent-1 (1290)');
    await userEvent.click(screen.getByRole('button', { name: /opponent-3 / }));
    screen.getByText('{"kind":"game","gameId":"game-3"}');
    cleanup();
    await showGames();
    expect(screen.queryByDisplayValue('Bullet (2,500)')).not.toBeNull();
  });

  it('analyses 20 more games, shows where it is and stops', async () => {
    await showGames();
    await userEvent.click(screen.getByRole('button', { name: 'Analyse 20 more games' }));
    expect(analyseNextGames).toHaveBeenCalledExactlyOnceWith();
    act(() => {
      replaceAnalysisProgress({
        status: 'running',
        gameId: 'game-1',
        doneGames: 2,
        totalGames: 20,
        donePositions: 0,
        totalPositions: 7,
      });
    });
    screen.getByText('Game 3 of 20');
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(stopGameAnalysis).toHaveBeenCalledOnce();
  });

  it('leads to the results by opening, which live under Progress', async () => {
    await showGames();
    await userEvent.click(screen.getByRole('button', { name: 'My results by opening' }));
    expect(screen.queryByText('{"kind":"progress"}')).not.toBeNull();
  });

  it('counts the games kept in the import section', async () => {
    await showGames();
    await userEvent.click(screen.getByRole('tab', { name: 'Import' }));
    expect(screen.queryByText('5,000 games on this device')).not.toBeNull();
  });
});
