import { describe, expect, it } from 'vitest';
import {
  type OpeningProgressInput,
  projectOpeningProgress,
  selectSearchedRows,
} from './opening-progress.core';
import { buildPlayedGames } from './played-game.test-utils';

const FRENCH = { openingId: 'french', openingName: 'French Defense', lineName: 'French Defense' };

function buildInput(change: Partial<OpeningProgressInput> = {}): OpeningProgressInput {
  const frenchGames = [
    ...buildPlayedGames(6, 'lost', { outcome: 'lost' }),
    ...buildPlayedGames(2, 'drawn', { outcome: 'drawn' }),
  ];
  return {
    games: [...frenchGames, ...buildPlayedGames(15, 'other', { timeClass: 'blitz' })],
    openingByGameId: new Map(frenchGames.map((game) => [game.id, FRENCH])),
    view: 'all',
    ...change,
  };
}

// @FollowsBlueprint test-pure-unit
describe('projectOpeningProgress', () => {
  it('puts the most played first, with its results and its name', () => {
    const { rows } = projectOpeningProgress(buildInput());
    expect(rows).toMatchObject([
      { openingId: 'other-openings', openingName: null, results: { games: 15, wins: 15 } },
      {
        openingId: 'french',
        openingName: 'French Defense',
        results: { games: 8, wins: 0, draws: 2, losses: 6 },
      },
    ]);
  });

  it('sums every opening up, and the last 20 games', () => {
    const progress = projectOpeningProgress(buildInput());
    expect(progress.games).toEqual({ games: 23, wins: 15, draws: 2, losses: 6 });
    expect(progress.recentGames.games).toBe(20);
  });

  it('keeps one cadence for the sums and the rows', () => {
    const progress = projectOpeningProgress(buildInput({ view: 'blitz' }));
    expect(progress.games.games).toBe(15);
    expect(progress.recentGames.games).toBe(15);
    expect(progress.rows.map((row) => row.openingId)).toEqual(['other-openings']);
  });
});

describe('selectSearchedRows', () => {
  const rows = ['Défense française', 'Caro-Kann', 'Pirc'].map((name) => ({ name }));

  it('shows the first ones until something is typed', () => {
    expect(selectSearchedRows(rows, ' ', 2)).toEqual(rows.slice(0, 2));
  });

  it('finds a part of a name without its accents nor its capitals', () => {
    expect(selectSearchedRows(rows, ' FRANCAISE ', 1)).toEqual([rows[0]]);
    expect(selectSearchedRows(rows, 'pïrc', 1)).toEqual([rows[2]]);
    expect(selectSearchedRows(rows, 'sicilian', 1)).toEqual([]);
  });

  it('keeps a letter whose capital takes two letters apart from those two', () => {
    const weiss = [{ name: 'Weiß' }];
    expect(selectSearchedRows(weiss, 'weiß', 1)).toEqual(weiss);
    expect(selectSearchedRows(weiss, 'weiss', 1)).toEqual([]);
  });
});
