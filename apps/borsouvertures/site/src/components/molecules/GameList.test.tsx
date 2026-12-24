// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { beforeAll, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { readOpeningIndexRequest } from '@/games/game-openings.setup';
import { buildPlayedGame } from '@/games/games.test-utils';
import { stubDecksFetch } from '@/routes/trainer-page.test-utils';
import { GameList } from './GameList';

beforeAll(async () => {
  stubDecksFetch([]);
  vi.stubGlobal('scrollTo', vi.fn());
  await readOpeningIndexRequest();
});

// @FollowsBlueprint test-component-render
it('separates two games, and draws no line under the last one', async () => {
  await act(() => {
    render(
      <GameList
        games={['first', 'second', 'last'].map((id) => buildPlayedGame({ id }))}
        analysisByGameId={new Map()}
        recalledCardIds={new Set()}
        boardStyle="veillee"
        onOpen={vi.fn()}
      />,
    );
    return Promise.resolve();
  });
  const isSeparated = screen
    .getAllByRole('listitem')
    .map((row) => row.outerHTML.includes('border-b'));
  expect(isSeparated).toEqual([true, true, false]);
});
