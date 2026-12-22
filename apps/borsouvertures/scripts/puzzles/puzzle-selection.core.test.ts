import { describe, expect, it } from 'vitest';
import type { PuzzleRow } from '../traps/puzzle-row.core';
import {
  buildPuzzleCandidate,
  buildRatingBands,
  ENDGAMES_ROTATION,
  findEndgameTheme,
  findTacticTheme,
  formatThemeCounts,
  hasOneAnswer,
  isWellTriedPuzzle,
  type PuzzleCandidate,
  pickPuzzles,
  TACTICS_ROTATION,
} from './puzzle-selection.core';

const ROW: PuzzleRow = {
  puzzleId: '0000D',
  fen: '5rk1/1p3ppp/pq3b2/8/8/1P1Q1N2/P4PPP/3R2K1 w - - 2 27',
  movesUci: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'],
  rating: 1460,
  ratingDeviation: 80,
  popularity: 90,
  plays: 1000,
  themes: ['fork'],
  openingTags: [],
  readerSide: 'black',
  fullMoveNumber: 27,
};

function buildCandidate(
  puzzleId: string,
  theme: string,
  rating: number,
  plays: number,
): PuzzleCandidate {
  return { puzzleId, theme, rating, plays, fen: '', movesUci: [] };
}

function countTheme(rotation: readonly string[], theme: string): number {
  return rotation.filter((candidate) => candidate === theme).length;
}

function buildMate(movesUci: string[], fen: string) {
  return { puzzleId: 'mates', theme: 'mateIn1', rating: 1000, fen, movesUci };
}

// @FollowsBlueprint test-pure-unit
describe('isWellTriedPuzzle', () => {
  it('keeps a puzzle on every limit', () => {
    expect(isWellTriedPuzzle(ROW)).toBe(true);
  });

  const refusedChanges: [string, Partial<PuzzleRow>][] = [
    ['less popular', { popularity: 89 }],
    ['less played', { plays: 999 }],
    ['less certain of its rating', { ratingDeviation: 81 }],
    ['longer than four reader moves', { movesUci: [...ROW.movesUci, 'i', 'j'] }],
  ];

  it.each(refusedChanges)('refuses a puzzle %s', (_label, change) => {
    expect(isWellTriedPuzzle({ ...ROW, ...change })).toBe(false);
  });
});

describe('findTacticTheme', () => {
  it.each([
    [['crushing', 'fork', 'middlegame'], 'fork'],
    [['discoveredAttack', 'discoveredCheck'], 'discoveredCheck'],
    [['discoveredAttack', 'discoveredCheck', 'doubleCheck'], 'doubleCheck'],
    [['mate', 'mateIn2', 'backRankMate', 'fork'], 'backRankMate'],
    [['mate', 'mateIn1', 'smotheredMate'], 'smotheredMate'],
    [['mate', 'mateIn1'], 'mateIn1'],
    [['mate', 'mateIn2', 'sacrifice'], 'mateIn2'],
    [['mate', 'mateIn3'], 'mateIn3'],
    [['mate', 'mateIn4', 'fork'], null],
    [['mate', 'mateIn2', 'quietMove'], null],
    [['fork', 'pin'], null],
    [['crushing', 'middlegame'], null],
    [['fork', 'endgame'], null],
  ])('reads %j as %s', (tags, theme) => {
    expect(findTacticTheme(tags)).toBe(theme);
  });
});

describe('findEndgameTheme', () => {
  it.each([
    [['endgame', 'pawnEndgame', 'crushing'], 'pawnEndgame'],
    [['endgame', 'pawnEndgame', 'promotion', 'advancedPawn'], 'promotion'],
    [['endgame', 'pawnEndgame', 'zugzwang', 'quietMove', 'defensiveMove'], 'zugzwang'],
    [['endgame', 'rookEndgame', 'fork'], null],
    [['endgame', 'rookEndgame', 'mate', 'mateIn4'], null],
    [['endgame', 'crushing'], null],
    [['middlegame', 'queenEndgame'], null],
  ])('reads %j as %s', (tags, theme) => {
    expect(findEndgameTheme(tags)).toBe(theme);
  });
});

describe('buildRatingBands', () => {
  it('covers 600 to 2099, with its own count from 1000 to 1699', () => {
    expect(
      buildRatingBands({ below: 1, dense: 2, above: 3 }).map((band) => [
        band.minimumRating,
        band.count,
      ]),
    ).toEqual([
      [600, 1],
      [700, 1],
      [800, 1],
      [900, 1],
      [1000, 2],
      [1100, 2],
      [1200, 2],
      [1300, 2],
      [1400, 2],
      [1500, 2],
      [1600, 2],
      [1700, 3],
      [1800, 3],
      [1900, 3],
      [2000, 3],
    ]);
  });
});

describe('hasOneAnswer', () => {
  it('accepts a line that replays legally', () => {
    expect(hasOneAnswer(buildMate(['d3d6', 'f8d8', 'd6d8', 'f6d8'], ROW.fen))).toBe(true);
  });

  it('refuses a line with an illegal move', () => {
    expect(hasOneAnswer(buildMate(['d3d6', 'f8d8', 'd6d8', 'f6a2'], ROW.fen))).toBe(false);
  });

  it('refuses a puzzle where the reader has another mate', () => {
    expect(hasOneAnswer(buildMate(['h8g8', 'a2a8'], '7k/8/6K1/8/8/8/R7/1R6 b - - 0 1'))).toBe(
      false,
    );
    expect(hasOneAnswer(buildMate(['h8g8', 'a2a8'], '7k/8/6K1/8/8/8/R7/8 b - - 0 1'))).toBe(true);
  });

  it('replays the piece a pawn becomes', () => {
    const fen = 'k7/8/8/8/8/8/6Kp/8 w - - 0 1';
    expect(hasOneAnswer(buildMate(['g2f2', 'h2h1n'], fen))).toBe(true);
    expect(hasOneAnswer(buildMate(['g2f2', 'h2h1'], fen))).toBe(false);
  });

  it('accepts a mate the opponent misses', () => {
    expect(hasOneAnswer(buildMate(['g6f5', 'g8g7'], '6k1/8/6K1/8/8/8/R7/8 w - - 0 1'))).toBe(true);
  });
});

describe('pickPuzzles', () => {
  it('takes the most played puzzle of each theme in turn, then sorts by rating', () => {
    const candidates = [
      buildCandidate('pin1', 'pin', 650, 10),
      buildCandidate('forkC', 'fork', 600, 20),
      buildCandidate('forkB', 'fork', 699, 30),
      buildCandidate('forkA', 'fork', 699, 30),
      buildCandidate('forkD', 'fork', 610, 5),
      buildCandidate('tooHigh', 'fork', 700, 999),
      buildCandidate('tooLow', 'fork', 599, 999),
      buildCandidate('refused', 'pin', 650, 999),
    ];
    const pick = {
      rotation: ['fork', 'pin'],
      isAccepted: (candidate: PuzzleCandidate) => candidate.puzzleId !== 'refused',
    };
    const listIds = (count: number) =>
      pickPuzzles(candidates, { ...pick, bands: [{ minimumRating: 600, count }] }).map(
        (candidate) => candidate.puzzleId,
      );
    expect(listIds(1)).toEqual(['forkA']);
    expect(listIds(2)).toEqual(['pin1', 'forkA']);
    expect(listIds(3)).toEqual(['pin1', 'forkA', 'forkB']);
    expect(listIds(4)).toEqual(['forkC', 'pin1', 'forkA', 'forkB']);
    expect(listIds(9)).toEqual(['forkC', 'forkD', 'pin1', 'forkA', 'forkB']);
  });

  it('gives a theme that comes twice in the rotation twice the puzzles', () => {
    const candidates = ['a', 'b', 'c'].flatMap((name) => [
      buildCandidate(`fork${name}`, 'fork', 600, 1),
      buildCandidate(`pin${name}`, 'pin', 600, 1),
    ]);
    const picked = pickPuzzles(candidates, {
      bands: [{ minimumRating: 600, count: 3 }],
      rotation: ['fork', 'pin', 'fork'],
      isAccepted: () => true,
    });
    expect(picked.map((candidate) => candidate.puzzleId)).toEqual(['forka', 'forkb', 'pina']);
  });

  it('asks the frequent themes twice and the others once', () => {
    expect(TACTICS_ROTATION).toHaveLength(34);
    expect(countTheme(TACTICS_ROTATION, 'fork')).toBe(2);
    expect(countTheme(TACTICS_ROTATION, 'interference')).toBe(1);
    expect(ENDGAMES_ROTATION).toHaveLength(10);
    expect(countTheme(ENDGAMES_ROTATION, 'pawnEndgame')).toBe(2);
    expect(countTheme(ENDGAMES_ROTATION, 'zugzwang')).toBe(1);
  });
});

describe('buildPuzzleCandidate and formatThemeCounts', () => {
  it('keeps what a puzzle needs, with its theme and its plays', () => {
    const { puzzleId, fen, movesUci, rating, plays } = ROW;
    expect(buildPuzzleCandidate(ROW, 'fork')).toEqual({
      puzzleId,
      fen,
      movesUci,
      rating,
      plays,
      theme: 'fork',
    });
  });

  it('counts the puzzles of each theme', () => {
    expect(
      formatThemeCounts('tactics', [
        buildCandidate('a', 'pin', 1, 1),
        buildCandidate('b', 'fork', 1, 1),
        buildCandidate('c', 'pin', 1, 1),
      ]),
    ).toEqual(['[build-puzzles] tactics: 3 puzzles', '  fork: 1', '  pin: 2']);
  });
});
