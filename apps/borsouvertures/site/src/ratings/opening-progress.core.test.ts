import { describe, expect, it } from 'vitest';
import {
  describeOpeningList,
  type OpeningProgressInput,
  projectOpeningProgress,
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

describe('describeOpeningList', () => {
  const rows = ['Défense française', 'Caro-Kann', 'Pirc'].map((name) => ({ name }));

  it('shows the first ones until something is typed, and offers the others', () => {
    expect(describeOpeningList(rows, ' ', 2)).toEqual({
      shownRows: rows.slice(0, 2),
      isNothingFound: false,
      canShowMore: true,
    });
    expect(describeOpeningList(rows, '', 3).canShowMore).toBe(false);
  });

  it('still offers the others when only an accent is typed, which searches nothing', () => {
    expect(describeOpeningList(rows, '\u0301', 2)).toMatchObject({
      shownRows: rows.slice(0, 2),
      canShowMore: true,
    });
  });

  it('finds a part of a name without its accents nor its capitals', () => {
    expect(describeOpeningList(rows, ' FRANCAISE ', 1)).toEqual({
      shownRows: [rows[0]],
      isNothingFound: false,
      canShowMore: false,
    });
    expect(describeOpeningList(rows, 'pïrc', 1).shownRows).toEqual([rows[2]]);
  });

  it('says when no name matches', () => {
    expect(describeOpeningList(rows, 'sicilian', 1)).toEqual({
      shownRows: [],
      isNothingFound: true,
      canShowMore: false,
    });
  });

  it('keeps a letter whose capital takes two letters apart from those two', () => {
    const weiss = [{ name: 'Weiß' }];
    expect(describeOpeningList(weiss, 'weiß', 1).shownRows).toEqual(weiss);
    expect(describeOpeningList(weiss, 'weiss', 1).shownRows).toEqual([]);
  });
});
