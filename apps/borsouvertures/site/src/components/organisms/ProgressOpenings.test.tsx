// @vitest-environment jsdom
import { derivePositionKey } from '@domain/position-key.core';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { keepPlayedGames, readPlayedGamesRequest } from '@/games/played-games.store';
import type { PlayedGame } from '@/games/played-game.types';
import { readOpeningIndexRequest } from '@/ratings/opening-index.setup';
import { buildPlayedGame, buildPlayedGames } from '@/ratings/played-game.test-utils';
import { appendReviewEvent } from '@/review/review-log.store';
import { buildReviewEvent } from '@/review/review.test-utils';
import { stubDecksFetch } from '@/routes/trainer-page.test-utils';
import { setPlayerName } from '@/state/appState';
import { ProgressOpenings } from './ProgressOpenings';

const PLAYER_NAME = 'invented-reader';
const FIRST_MOVES = ['d2d4', 'c2c4', 'f2f4', 'b2b3', 'b2b4', 'g2g3'];
const KNIGHTS_OUT_AND_BACK = ['g8f6', 'g1f3', 'f6g8', 'f3g1'];
const ROWS_SHOWN_FIRST = 5;
const ROWS_OF_ALL_OPENINGS = 2;

const MONTH_BY_OUTCOME = { won: '02', drawn: '02', lost: '01' } as const;

function buildMovesFrom(firstMove: string): string[] {
  return [firstMove, ...Array.from({ length: 5 }, () => KNIGHTS_OUT_AND_BACK).flat()];
}

function buildKingPawnGames(
  count: number,
  outcome: PlayedGame['outcome'],
  timeClass: PlayedGame['timeClass'],
): PlayedGame[] {
  return buildPlayedGames(count, `king-pawn-${outcome}`, {
    outcome,
    timeClass,
    endedAt: `2026-${MONTH_BY_OUTCOME[outcome]}-01T10:00:00.000Z`,
    movesUci: buildMovesFrom('e2e4'),
  });
}

beforeAll(async () => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  stubDecksFetch([]);
  setPlayerName('chesscom', PLAYER_NAME);
  await keepPlayedGames(PLAYER_NAME, [
    ...FIRST_MOVES.map((firstMove) =>
      buildPlayedGame(firstMove, { movesUci: buildMovesFrom(firstMove) }),
    ),
    ...buildKingPawnGames(5, 'won', 'blitz'),
    ...buildKingPawnGames(3, 'drawn', 'rapid'),
    ...buildKingPawnGames(12, 'lost', 'rapid'),
  ]);
  await Promise.all([readPlayedGamesRequest(), readOpeningIndexRequest(true)]);
});

async function showOpenings(hasGames = true): Promise<void> {
  await act(async () => {
    render(<ProgressOpenings hasGames={hasGames} />);
    await Promise.resolve();
  });
}

function listRows(): HTMLElement[] {
  return within(screen.getByRole('list')).getAllByRole('listitem');
}

function listOpeningRows(): (string | null)[] {
  return listRows()
    .slice(ROWS_OF_ALL_OPENINGS)
    .map((row) => row.textContent);
}

// @FollowsBlueprint test-component-render
it('shows five openings, all of them on demand, and says when a search finds none', async () => {
  await showOpenings();
  expect(listOpeningRows()).toHaveLength(ROWS_SHOWN_FIRST);
  const openingCount = FIRST_MOVES.length + 1;
  const showAll = screen.getByRole('button', { name: `Show all ${openingCount}` });
  expect(showAll.parentElement?.className).toContain('pt-3');
  await userEvent.type(screen.getByRole('searchbox'), 'no such opening');
  expect(listOpeningRows()).toStrictEqual(['No opening with that name.']);
  expect(showAll.isConnected).toBe(false);
  await userEvent.clear(screen.getByRole('searchbox'));
  await userEvent.click(screen.getByRole('button', { name: `Show all ${openingCount}` }));
  expect(listOpeningRows()).toHaveLength(openingCount);
  expect(screen.queryByRole('button', { name: /^Show all/ })).toBeNull();
});

it('writes all his games, his last 20, then the most played opening, in one form', async () => {
  await showOpenings();
  const firstRows = listRows().slice(0, ROWS_OF_ALL_OPENINGS + 1);
  expect(firstRows.map((row) => row.textContent)).toStrictEqual([
    'All games26 games42% wins',
    'Last 20 games20 games55% wins',
    "King's Pawn Game20 games25% wins",
  ]);
});

it('splits the bar by the counts, one look per part, and says them to a screen reader', async () => {
  await showOpenings();
  const bar = screen.getByRole('img', { name: 'Won 5, drawn 3, lost 12' });
  const parts = [...bar.children];
  expect(parts.map((part) => part.getAttribute('style'))).toStrictEqual([
    'flex-grow: 5;',
    'flex-grow: 3;',
    'flex-grow: 12;',
  ]);
  expect(parts.map((part) => part.className)).toStrictEqual([
    expect.stringContaining('bg-recalled'),
    expect.stringContaining('--image-drawn'),
    expect.stringContaining('border-missed'),
  ]);
});

it('draws no part for a result he never had', async () => {
  await showOpenings();
  const [bar] = screen.getAllByRole('img', { name: 'Won 1, drawn 0, lost 0' });
  expect(bar?.children).toHaveLength(1);
});

it('follows the time control, and says when it has no game', async () => {
  await showOpenings();
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Time control' }), 'blitz');
  expect(listRows().map((row) => row.textContent)).toStrictEqual([
    'All games5 games100% wins',
    'Last 20 games5 games100% wins',
    "King's Pawn Game5 games100% wins",
  ]);
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Time control' }), 'daily');
  screen.getByText('No game yet.');
  expect(screen.queryByRole('list')).toBeNull();
});

it('leaves out an opening he trained and never played', async () => {
  const italianFen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3';
  appendReviewEvent(
    buildReviewEvent(1, `name:${derivePositionKey(italianFen)}`, '2026-03-20T08:00:00.000Z'),
  );
  await showOpenings();
  await userEvent.type(screen.getByRole('searchbox'), 'Italian');
  expect(listOpeningRows()).toStrictEqual(['No opening with that name.']);
});

it('invites him to add his games while he has none', async () => {
  setPlayerName('chesscom', 'someone-else');
  await showOpenings(false);
  screen.getByText('Add your games to see how each opening does for you.');
  screen.getByRole('button', { name: 'Add my games' });
  expect(screen.queryByRole('list')).toBeNull();
  setPlayerName('chesscom', PLAYER_NAME);
});
