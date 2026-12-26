import { describe, expect, it } from 'vitest';
import {
  computeWinPercent,
  listGamesNewestFirst,
  projectOpeningPerformances,
} from './opening-performance.core';
import { buildMovesUci, buildPlayedGame, buildPlayedGames } from './played-game.test-utils';

function buildGames() {
  return [
    ...buildPlayedGames(5, 'french', { endedAt: '2026-01-01T10:00:00.000Z', outcome: 'lost' }),
    ...buildPlayedGames(2, 'sicilian', { timeClass: 'bullet' }),
    ...buildPlayedGames(2, 'caro', { timeClass: 'blitz' }),
    ...buildPlayedGames(15, 'unknown', { outcome: 'drawn' }),
  ];
}

function findOpenings(games: readonly { id: string }[]) {
  return new Map(
    games
      .filter((game) => !game.id.startsWith('unknown'))
      .map((game) => [game.id, game.id.replace(/\d+$/, '')]),
  );
}

// @FollowsBlueprint test-pure-unit
describe('computeWinPercent', () => {
  it('counts the wins out of the games, so a draw is not a win', () => {
    expect(computeWinPercent({ games: 4, wins: 1, draws: 3, losses: 0 })).toBe(25);
  });

  it('is a whole number', () => {
    expect(computeWinPercent({ games: 3, wins: 2, draws: 0, losses: 1 })).toBe(67);
  });
});

describe('listGamesNewestFirst', () => {
  it('orders by end, then by id', () => {
    const old = buildPlayedGame('old', { endedAt: '2026-01-01T10:00:00.000Z' });
    const twin = buildPlayedGame('b');
    const first = buildPlayedGame('a');
    expect(listGamesNewestFirst([old, twin, first])).toEqual([first, twin, old]);
  });
});

describe('projectOpeningPerformances', () => {
  it('ranks the openings by games, then by name, over every cadence', () => {
    const games = buildGames();
    const { all, recent, openings } = projectOpeningPerformances(games, findOpenings(games), 'all');
    expect(openings.map((opening) => [opening.openingId, opening.games])).toEqual([
      ['french', 5],
      ['caro', 2],
      ['sicilian', 2],
    ]);
    expect(openings[0]).toMatchObject({ losses: 5, performanceMinusOwnRating: -222 });
    expect(all).toMatchObject({ games: 24, wins: 4, draws: 15, losses: 5 });
    expect(recent).toMatchObject({ games: 20, wins: 4, draws: 15, losses: 1 });
  });

  it('adds the gap to the opponents to what the results are worth', () => {
    const games = [
      ...buildPlayedGames(4, 'french', { opponentRating: 1310 }),
      ...buildPlayedGames(3, 'french-drawn', { opponentRating: 1310, outcome: 'drawn' }),
      ...buildPlayedGames(8, 'french-lost', { opponentRating: 1310, outcome: 'lost' }),
    ];
    const openingIds = new Map(games.map((game) => [game.id, 'french']));
    expect(projectOpeningPerformances(games, openingIds, 'all').openings).toEqual([
      {
        openingId: 'french',
        games: 15,
        wins: 4,
        draws: 3,
        losses: 8,
        performanceMinusOwnRating: -74,
      },
    ]);
  });

  it('leaves out a game under 10 moves', () => {
    const counted = buildPlayedGames(5, 'french', { movesUci: buildMovesUci(19) });
    const short = buildPlayedGames(3, 'caro', { movesUci: buildMovesUci(18) });
    const games = [...counted, ...short];
    const { all, recent, openings } = projectOpeningPerformances(games, findOpenings(games), 'all');
    expect(openings.map((opening) => [opening.openingId, opening.games])).toEqual([['french', 5]]);
    expect([all.games, recent.games]).toEqual([5, 5]);
  });

  it('keeps one cadence when asked', () => {
    const games = buildGames();
    const { all, openings } = projectOpeningPerformances(games, findOpenings(games), 'bullet');
    expect(all.games).toBe(2);
    expect(openings.map((opening) => opening.openingId)).toEqual(['sicilian']);
  });
});
