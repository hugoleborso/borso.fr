import { describe, expect, it } from 'vitest';
import {
  ACCEPTED_MOVE_MARGIN,
  BLUNDER_DROP,
  decideBlunder,
  listBlunderCandidates,
  listPositionFens,
  LOST_BELOW_PERCENT,
} from './blunder.core';
import { FEN_BEFORE_NF6, SCHOLAR_MATE_UCI } from './games.test-utils';

const GAME = { movesUci: SCHOLAR_MATE_UCI };

const BLUNDER = { grade: 'blunder', loss: 20 } as const;

// @FollowsBlueprint test-pure-unit
describe('decideBlunder', () => {
  it('holds the thresholds of the spec', () => {
    expect([BLUNDER_DROP, LOST_BELOW_PERCENT, ACCEPTED_MOVE_MARGIN]).toEqual([15, 20, 5]);
  });

  it('records the position, the move played, the best one and those about as good', () => {
    expect(
      decideBlunder(
        GAME,
        5,
        [
          { moveUci: 'g7g6', winningPercent: 47.64 },
          { moveUci: 'd8e7', winningPercent: 42.64 },
          { moveUci: 'd8f6', winningPercent: 42.63 },
          { moveUci: 'g8f6', winningPercent: 0.06 },
        ],
        { grade: 'miss', loss: 20 },
      ),
    ).toEqual({
      kind: 'miss',
      ply: 5,
      fen: FEN_BEFORE_NF6,
      playedUci: 'g8f6',
      bestUci: 'g7g6',
      acceptedUci: ['g7g6', 'd8e7'],
      winningPercentBefore: 47.6,
      winningPercentAfter: 0.1,
    });
  });

  it.each([
    ['blunder', 'blunder'],
    ['miss', 'miss'],
    ['mistake', undefined],
  ] as const)('makes of a move graded %s a replay of kind %s', (grade, kind) => {
    const evaluations = [
      { moveUci: 'g7g6', winningPercent: 60 },
      { moveUci: 'g8f6', winningPercent: 40 },
    ];
    expect(decideBlunder(GAME, 5, evaluations, { grade, loss: 20 })?.kind).toBe(kind);
  });

  it('answers null without a grade', () => {
    const evaluations = [{ moveUci: 'g8f6', winningPercent: 40 }];
    expect(decideBlunder(GAME, 5, evaluations, undefined)).toBeNull();
  });

  it('answers null without an evaluation of the move played', () => {
    const evaluations = [{ moveUci: 'g7g6', winningPercent: 60 }];
    expect(decideBlunder(GAME, 5, evaluations, BLUNDER)).toBeNull();
    expect(decideBlunder(GAME, 5, [], BLUNDER)).toBeNull();
  });
});

describe('listBlunderCandidates', () => {
  it('keeps the plies of the reader where his chances fall by 10 points or more', () => {
    const percents = [50, 40, 60, 50, 60, 50.1];
    expect(listBlunderCandidates(percents, 'white')).toEqual([0, 2]);
    expect(listBlunderCandidates([50, 90, 80, 90, 60], 'black')).toEqual([1, 3]);
  });

  it('leaves out the falls on the moves of the opponent', () => {
    expect(listBlunderCandidates([80, 80, 60], 'white')).toEqual([]);
    expect(listBlunderCandidates([80, 60, 60], 'black')).toEqual([]);
  });

  it('starts at 15 percent, under the limit the slower search holds', () => {
    expect(listBlunderCandidates([15, 5], 'white')).toEqual([0]);
    expect(listBlunderCandidates([14.9, 0], 'white')).toEqual([]);
  });

  it('skips a position without an evaluation, on either side of the move', () => {
    expect(listBlunderCandidates([null, 0], 'white')).toEqual([]);
    expect(listBlunderCandidates([80, null, 80, 10], 'white')).toEqual([2]);
    expect(listBlunderCandidates([80], 'white')).toEqual([]);
  });
});

describe('listPositionFens', () => {
  it('lists the start and the position after each move', () => {
    const fens = listPositionFens(SCHOLAR_MATE_UCI);
    expect(fens).toHaveLength(8);
    expect(fens[0]).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    expect(fens[5]).toBe(FEN_BEFORE_NF6);
    expect(fens[7]).toBe('r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4');
  });
});
