// @vitest-environment jsdom
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { keepPlayedGames, readPlayedGamesRequest } from '@/games/played-games.store';
import { readOpeningIndexRequest } from '@/ratings/opening-index.setup';
import { buildPlayedGame } from '@/ratings/played-game.test-utils';
import { readReviewLogRequest } from '@/review/review-log.store';
import { stubDecksFetch } from '@/routes/trainer-page.test-utils';
import { setPlayerName } from '@/state/appState';
import { ProgressOpenings } from './ProgressOpenings';

const PLAYER_NAME = 'invented-reader';
const FIRST_MOVES = ['e2e4', 'd2d4', 'c2c4', 'f2f4', 'b2b3', 'b2b4', 'g2g3'];
const KNIGHTS_OUT_AND_BACK = ['g8f6', 'g1f3', 'f6g8', 'f3g1'];
const ROWS_SHOWN_FIRST = 5;

beforeAll(async () => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  stubDecksFetch([]);
  setPlayerName('chesscom', PLAYER_NAME);
  await keepPlayedGames(
    PLAYER_NAME,
    FIRST_MOVES.map((firstMove) =>
      buildPlayedGame(firstMove, {
        movesUci: [firstMove, ...Array.from({ length: 5 }, () => KNIGHTS_OUT_AND_BACK).flat()],
      }),
    ),
  );
  await Promise.all([
    readPlayedGamesRequest(),
    readReviewLogRequest(),
    readOpeningIndexRequest(true),
  ]);
});

function listRowsUnderTheTotal(): (string | null)[] {
  return within(screen.getByRole('list'))
    .getAllByRole('listitem')
    .slice(1)
    .map((row) => row.textContent);
}

// @FollowsBlueprint test-component-render
it('shows five openings, all of them on demand, and says when a search finds none', async () => {
  await act(async () => {
    render(<ProgressOpenings hasGames />);
    await Promise.resolve();
  });
  expect(listRowsUnderTheTotal()).toHaveLength(ROWS_SHOWN_FIRST);
  const showAll = screen.getByRole('button', { name: `Show all ${FIRST_MOVES.length}` });
  expect(showAll.parentElement?.className).toContain('pt-3');
  await userEvent.type(screen.getByRole('searchbox'), 'no such opening');
  expect(listRowsUnderTheTotal()).toStrictEqual(['No opening with that name.']);
  expect(showAll.isConnected).toBe(false);
  await userEvent.clear(screen.getByRole('searchbox'));
  await userEvent.click(screen.getByRole('button', { name: `Show all ${FIRST_MOVES.length}` }));
  expect(listRowsUnderTheTotal()).toHaveLength(FIRST_MOVES.length);
  expect(screen.queryByRole('button', { name: /^Show all/ })).toBeNull();
});

it('writes the caption beside the figures, so a search that finds nothing still fits', async () => {
  await act(async () => {
    render(<ProgressOpenings hasGames />);
    await Promise.resolve();
  });
  const figures = screen.getByText(/^In games: gap/).closest('.grid');
  expect(figures?.textContent).toContain('Last 20 games');
});

it('gives the place of the invitation to the answer while a search finds nothing', async () => {
  await act(async () => {
    render(<ProgressOpenings hasGames={false} />);
    await Promise.resolve();
  });
  screen.getByRole('button', { name: 'Add my games' });
  await userEvent.type(screen.getByRole('searchbox'), 'no such opening');
  screen.getByText('No opening with that name.');
  expect(screen.queryByRole('button', { name: 'Add my games' })).toBeNull();
  await userEvent.clear(screen.getByRole('searchbox'));
  screen.getByRole('button', { name: 'Add my games' });
});
