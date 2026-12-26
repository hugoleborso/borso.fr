import { describe, expect, it } from 'vitest';
import type { GameAnalysis, GameBlunder, PlayedGame } from '@/games/played-game.types';
import { buildMovesUci, buildPlayedGame, buildPlayedGames } from '@/ratings/played-game.test-utils';
import { listClockSignals } from './clock.core';

const TIMEOUT = { outcome: 'lost', ending: 'timeout' } as const;

function buildBlunder(ply: number, winningPercentAfter = 40): GameBlunder {
  return {
    kind: 'blunder',
    ply,
    fen: '',
    playedUci: 'e2e4',
    bestUci: 'd2d4',
    acceptedUci: ['d2d4'],
    winningPercentBefore: 60,
    winningPercentAfter,
  };
}

function analyse(game: PlayedGame, blunders: GameBlunder[]): GameAnalysis {
  return { id: game.id, analysedAt: '2026-03-02T10:00:00.000Z', blunders };
}

function buildGames(timeouts: number, others: number, overrides: Partial<PlayedGame> = {}) {
  return [
    ...buildPlayedGames(timeouts, 'timeout', { ...TIMEOUT, ...overrides }),
    ...buildPlayedGames(others, 'other', overrides),
  ];
}

function buildTimedBlunders(count: number, overrides: Partial<PlayedGame>, ply: number) {
  const games = buildPlayedGames(count, `ply${ply}n`, overrides);
  return { games, analyses: games.map((game) => analyse(game, [buildBlunder(ply)])) };
}

function buildStarts(count: number, secondsLeft: number, plies = 29) {
  return buildPlayedGames(count, `left${secondsLeft}n`, {
    clockSecondsByPly: Array.from({ length: plies }, (_unused, index) =>
      index === 28 ? secondsLeft : 600,
    ),
  });
}

// @FollowsBlueprint test-pure-unit
describe('listClockSignals', () => {
  it('is silent with no game', () => {
    expect(listClockSignals([], [])).toEqual([]);
  });

  it('leaves out the games under 10 moves', () => {
    expect(listClockSignals(buildGames(5, 15, { movesUci: buildMovesUci(18) }), [])).toEqual([]);
    expect(listClockSignals(buildGames(5, 15, { movesUci: buildMovesUci(19) }), [])).toHaveLength(
      1,
    );
  });

  describe('timeouts in good positions', () => {
    it('counts the games lost on time that never fell under 20% of winning chances', () => {
      const games = buildPlayedGames(5, 'a', TIMEOUT);
      const blundersByGame = [
        [],
        [buildBlunder(3, 20)],
        [],
        [buildBlunder(3, 50), buildBlunder(5, 19)],
      ];
      const analyses = games
        .slice(0, blundersByGame.length)
        .map((game, index) => analyse(game, blundersByGame[index] ?? []));
      expect(listClockSignals(games, analyses)).toEqual([
        { kind: 'timeouts-in-good-positions', figure: 3, total: 4 },
      ]);
      expect(listClockSignals(games, analyses.slice(1))).toEqual([]);
    });
  });

  describe('many timeouts', () => {
    it('speaks from one game in ten, over 20 games', () => {
      expect(listClockSignals(buildGames(2, 18), [])).toEqual([
        { kind: 'many-timeouts', figure: 2, total: 20 },
      ]);
      expect(listClockSignals(buildGames(2, 17), [])).toEqual([]);
      expect(listClockSignals(buildGames(2, 20), [])).toEqual([]);
    });

    it('never counts a game won on time or lost another way', () => {
      const wonOnTime = buildPlayedGames(20, 'a', { ending: 'timeout' });
      const lostOnTheBoard = buildPlayedGames(20, 'b', { outcome: 'lost' });
      expect(listClockSignals([...wonOnTime, ...lostOnTheBoard], [])).toEqual([]);
    });

    it('reads blitz and never bullet or daily games', () => {
      expect(listClockSignals(buildGames(5, 15, { timeClass: 'blitz' }), [])).toHaveLength(1);
      expect(listClockSignals(buildGames(5, 15, { timeClass: 'bullet' }), [])).toEqual([]);
      expect(listClockSignals(buildGames(5, 15, { timeClass: 'daily' }), [])).toEqual([]);
    });

    it('reads the last 50 games only', () => {
      const old = buildPlayedGames(20, 'old', {
        ...TIMEOUT,
        endedAt: '2025-01-01T10:00:00.000Z',
      });
      const recent = buildPlayedGames(45, 'recent');
      expect(listClockSignals([...old, ...recent], [])).toEqual([
        { kind: 'many-timeouts', figure: 5, total: 50 },
      ]);
    });
  });

  describe('hasty blunders', () => {
    it.each([
      ['a white move counted from zero', { clockSecondsByPly: [300, 600, 295] }, 2],
      ['a white move counted from one', { clockSecondsByPly: [300, 600, 295] }, 3],
      [
        'a black move counted from zero',
        { readerSide: 'black', clockSecondsByPly: [600, 300, 600, 295] },
        3,
      ],
      [
        'a black move counted from one',
        { readerSide: 'black', clockSecondsByPly: [600, 300, 600, 295] },
        4,
      ],
      ['a first move', { clockSecondsByPly: [595] }, 0],
      ['a move with an increment', { incrementSeconds: 2, clockSecondsByPly: [597] }, 0],
      ['a move with no known increment', { incrementSeconds: null, clockSecondsByPly: [595] }, 0],
    ] as const)('reads %s played in 5 seconds with half the time left', (_name, clock, ply) => {
      const overrides = { ...clock, clockSecondsByPly: [...clock.clockSecondsByPly] };
      const { games, analyses } = buildTimedBlunders(10, overrides, ply);
      expect(listClockSignals(games, analyses)).toEqual([
        { kind: 'hasty-blunders', figure: 100, total: 10 },
      ]);
    });

    it.each([
      ['played in 6 seconds', { clockSecondsByPly: [594] }, 0],
      ['played in 6 with the increment', { incrementSeconds: 1, clockSecondsByPly: [595] }, 0],
      ['played short of time', { clockSecondsByPly: [299, 600, 298] }, 2],
      ['past the clock record', { clockSecondsByPly: [598] }, 4],
      ['with no clock', { clockSecondsByPly: null }, 0],
      ['with no known time', { initialSeconds: null, clockSecondsByPly: [598] }, 0],
    ] as const)('is silent on blunders %s', (_name, clock, ply) => {
      const clockSecondsByPly =
        clock.clockSecondsByPly === null ? null : [...clock.clockSecondsByPly];
      const { games, analyses } = buildTimedBlunders(10, { ...clock, clockSecondsByPly }, ply);
      expect(listClockSignals(games, analyses)).toEqual([]);
    });

    it('leaves out the misses, which the advice never names', () => {
      const { games, analyses } = buildTimedBlunders(10, { clockSecondsByPly: [598] }, 0);
      expect(listClockSignals(games, analyses)).toHaveLength(1);
      const withMisses = analyses.map((analysis) => ({
        ...analysis,
        blunders: analysis.blunders.map((blunder) => ({ ...blunder, kind: 'miss' as const })),
      }));
      expect(listClockSignals(games, withMisses)).toEqual([]);
    });

    it('asks 10 timed blunders and half of them hasty', () => {
      const hasty = buildTimedBlunders(5, { clockSecondsByPly: [598] }, 0);
      const slow = buildTimedBlunders(6, { clockSecondsByPly: [500, 600, 400] }, 2);
      const read = (slowCount: number) =>
        listClockSignals(
          [...hasty.games, ...slow.games.slice(0, slowCount)],
          [...hasty.analyses, ...slow.analyses],
        );
      expect(read(4)).toEqual([]);
      expect(read(5)).toEqual([{ kind: 'hasty-blunders', figure: 50, total: 10 }]);
      expect(read(6)).toEqual([]);
    });

    it('leaves out a blunder played after the last clock reading', () => {
      const { games, analyses } = buildTimedBlunders(10, { clockSecondsByPly: [598] }, 0);
      const untimed = buildTimedBlunders(3, { clockSecondsByPly: [598] }, 40);
      expect(
        listClockSignals([...games, ...untimed.games], [...analyses, ...untimed.analyses]),
      ).toEqual([{ kind: 'hasty-blunders', figure: 100, total: 10 }]);
    });

    it('leaves out a game that was not analysed', () => {
      const { games, analyses } = buildTimedBlunders(10, { clockSecondsByPly: [598] }, 0);
      const extra = buildPlayedGame('extra', { clockSecondsByPly: [598] });
      expect(listClockSignals([...games, extra], analyses)).toEqual([
        { kind: 'hasty-blunders', figure: 100, total: 10 },
      ]);
    });
  });

  describe('slow start', () => {
    it('averages the time used after 15 moves, over 10 games', () => {
      expect(listClockSignals([...buildStarts(5, 240), ...buildStarts(5, 300)], [])).toEqual([
        { kind: 'slow-start', figure: 55, total: 10 },
      ]);
      expect(listClockSignals(buildStarts(10, 300), [])).toEqual([
        { kind: 'slow-start', figure: 50, total: 10 },
      ]);
      expect(listClockSignals(buildStarts(10, 306), [])).toEqual([]);
      expect(listClockSignals(buildStarts(9, 240), [])).toEqual([]);
    });

    it('reads the clock of the side he played', () => {
      const clockSecondsByPly = Array.from({ length: 30 }, (_unused, ply) => 600 - 240 * (ply % 2));
      const games = buildPlayedGames(10, 'black', {
        readerSide: 'black',
        clockSecondsByPly: clockSecondsByPly.with(29, 240),
      });
      expect(listClockSignals(games, [])).toEqual([{ kind: 'slow-start', figure: 60, total: 10 }]);
    });

    it('leaves out a game shorter than 15 moves', () => {
      const games = [...buildStarts(9, 240), ...buildStarts(5, 0, 28)];
      expect(listClockSignals(games, [])).toEqual([]);
    });
  });
});
