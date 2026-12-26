// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { readOpeningIndexRequest } from '@/games/game-openings.setup';
import { buildAnalysis, buildBlunder, buildPlayedGame } from '@/games/games.test-utils';
import { stubDecksFetch } from '@/routes/trainer-page.test-utils';
import { GameList } from './GameList';

function buildReplays(id: string, ...kinds: ('blunder' | 'miss')[]) {
  return buildAnalysis({
    id,
    blunders: kinds.map((kind, index) => buildBlunder({ kind, ply: index })),
  });
}

beforeAll(async () => {
  stubDecksFetch([]);
  vi.stubGlobal('scrollTo', vi.fn());
  await readOpeningIndexRequest();
});

afterEach(cleanup);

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

it('counts the blunders and the misses of a game apart, and no kind without a move', async () => {
  const analyses = [
    buildReplays('mixed', 'blunder', 'miss', 'miss'),
    buildReplays('missed', 'miss'),
    buildReplays('blundered', 'blunder', 'blunder'),
  ];
  await act(() => {
    render(
      <GameList
        games={analyses.map(({ id }) => buildPlayedGame({ id, clockSecondsByPly: null }))}
        analysisByGameId={new Map(analyses.map((analysis) => [analysis.id, analysis]))}
        recalledCardIds={new Set()}
        boardStyle="veillee"
        onOpen={vi.fn()}
      />,
    );
    return Promise.resolve();
  });
  const waiting = screen
    .getAllByRole('listitem')
    .map((row) =>
      [...row.querySelectorAll('.sr-only')]
        .map((text) => text.textContent)
        .filter((text) => text.endsWith('to replay')),
    );
  expect(waiting).toEqual([
    ['1 blunder to replay', '2 misses to replay'],
    ['1 miss to replay'],
    ['2 blunders to replay'],
  ]);
});
