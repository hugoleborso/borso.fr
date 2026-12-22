import { describe, expect, it } from 'vitest';
import {
  listGamesNewestFirst,
  projectGamePerformance,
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
describe('projectGamePerformance', () => {
  it('has no rating under 5 games, with the count', () => {
    expect(projectGamePerformance(buildPlayedGames(4, 'a'))).toEqual({
      games: 4,
      wins: 4,
      draws: 0,
      losses: 0,
      performance: null,
      performanceMinusOwnRating: null,
      anchorTimeClass: null,
      hasMixedTimeClasses: false,
      isProvisional: true,
    });
    expect(projectGamePerformance([]).performance).toBeNull();
  });

  it('reads 5 straight wins as 222 points over his level, and as provisional', () => {
    expect(projectGamePerformance(buildPlayedGames(5, 'a', { opponentRating: 1310 }))).toEqual({
      games: 5,
      wins: 5,
      draws: 0,
      losses: 0,
      performance: 1532,
      performanceMinusOwnRating: 232,
      anchorTimeClass: 'rapid',
      hasMixedTimeClasses: false,
      isProvisional: true,
    });
  });

  it('is settled from 15 games, and counts wins, draws and losses', () => {
    const games = [
      ...buildPlayedGames(4, 'won'),
      ...buildPlayedGames(3, 'drawn', { outcome: 'drawn' }),
      ...buildPlayedGames(8, 'lost', { outcome: 'lost' }),
    ];
    const performance = projectGamePerformance(games);
    expect(performance).toMatchObject({ games: 15, wins: 4, draws: 3, losses: 8 });
    expect(performance).toMatchObject({ performance: 1216, performanceMinusOwnRating: -84 });
    expect(performance.isProvisional).toBe(false);
    expect(projectGamePerformance(games.slice(1)).isProvisional).toBe(true);
  });

  it('anchors mixed cadences to the most played one', () => {
    const games = [
      ...buildPlayedGames(2, 'rapid', { outcome: 'drawn' }),
      ...buildPlayedGames(4, 'bullet', {
        timeClass: 'bullet',
        outcome: 'drawn',
        readerRating: 1000,
        opponentRating: 1060,
      }),
    ];
    expect(projectGamePerformance(games)).toMatchObject({
      performance: 1040,
      performanceMinusOwnRating: 40,
      anchorTimeClass: 'bullet',
      hasMixedTimeClasses: true,
    });
  });

  it.each([
    ['rapid', 'blitz'],
    ['blitz', 'daily'],
    ['daily', 'bullet'],
  ] as const)('prefers %s to %s when both are played as much', (preferred, other) => {
    const games = [
      ...buildPlayedGames(3, other, { timeClass: other }),
      ...buildPlayedGames(3, preferred, { timeClass: preferred }),
    ];
    expect(projectGamePerformance(games).anchorTimeClass).toBe(preferred);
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
