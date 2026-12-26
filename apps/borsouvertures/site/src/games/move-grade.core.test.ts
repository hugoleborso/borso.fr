import { describe, expect, it, vi } from 'vitest';
import type { MoveEvaluation } from '@/opponent/stockfish-analysis.core';
import { SCHOLAR_MATE_UCI } from './games.test-utils';
import {
  type GameReadings,
  gradeGame,
  gradeMove,
  listComparisons,
  listGapsToConfirm,
  listOtherMoves,
  listPliesToReadFurther,
  listSharpPlies,
  type MoveReading,
  readComparedMove,
  readScreenedMove,
  type ScreenedPosition,
} from './move-grade.core';

const GAME: GameReadings['game'] = {
  movesUci: ['e2e4', 'e7e5', 'g1f3'],
  readerSide: 'white',
};
const isNever = () => false;
const isAlways = () => true;

function buildReading(change: Partial<MoveReading>): MoveReading {
  return { before: 50, after: 50, isBest: false, bestOtherMove: 50, ...change };
}

function readLoss(change: Partial<MoveReading>): number {
  return gradeMove(buildReading(change), undefined, isNever).loss;
}

function gradeSacrificeAt(before: number): string {
  const reading = buildReading({ before, after: before, isBest: true, bestOtherMove: before });
  return gradeMove(reading, undefined, isAlways).grade;
}

function gradeGap(bestOtherMove: number | null, isBest = true): string {
  const reading = buildReading({ before: 60, after: 60, isBest, bestOtherMove });
  return gradeMove(reading, undefined, isNever).grade;
}

function buildLevelScreening(percent: number): ScreenedPosition[] {
  return ['e2e4', 'e7e5', 'd2d4', 'a7a6'].map((bestUci) => ({ readerPercent: percent, bestUci }));
}

function gradeLoss(loss: number, before = 60): string {
  return gradeMove(buildReading({ before, after: before - loss }), undefined, isNever).grade;
}

// @FollowsBlueprint test-pure-unit
describe('the grade of a loss', () => {
  it.each([
    [0, 'excellent'],
    [2, 'excellent'],
    [2.1, 'good'],
    [5, 'good'],
    [5.1, 'inaccuracy'],
    [10, 'inaccuracy'],
    [10.1, 'mistake'],
    [14.9, 'mistake'],
    [15, 'blunder'],
    [60, 'blunder'],
  ])('of %d points is %s', (loss, grade) => {
    expect(gradeLoss(loss)).toBe(grade);
  });

  it('is never a blunder from under 20 points', () => {
    expect(gradeLoss(15, 20)).toBe('blunder');
    expect(gradeLoss(15, 19.9)).toBe('mistake');
    const opponentError = buildReading({ before: 95, after: 80.1 });
    const reading = buildReading({ before: 19.9, after: 1 });
    expect(gradeMove(reading, opponentError, isNever).grade).toBe('mistake');
  });

  it('keeps the loss to one decimal, and none for the best move or for a gain', () => {
    expect(readLoss({ before: 60, after: 58.76 })).toBe(1.2);
    expect(readLoss({ before: 60, after: 20.04 })).toBe(40);
    expect(readLoss({ before: 60, after: 48.04 })).toBe(12);
    expect(readLoss({ before: 60, after: 40, isBest: true })).toBe(0);
    expect(readLoss({ before: 60, after: 70 })).toBe(0);
  });
});

describe('a miss', () => {
  const opponentError = buildReading({ before: 50, after: 20 });

  function gradeAnswer(after: number, opponentMove: MoveReading | undefined = opponentError) {
    return gradeMove(buildReading({ before: 80, after }), opponentMove, isNever).grade;
  }

  it('leaves him no more than 5 points under what he had before the error', () => {
    expect(gradeAnswer(50)).toBe('miss');
    expect(gradeAnswer(45)).toBe('miss');
    expect(gradeAnswer(44.9)).toBe('blunder');
  });

  it('needs an error of the opponent that gave him 10 points', () => {
    expect(gradeAnswer(65, buildReading({ before: 35, after: 25 }))).toBe('miss');
    expect(gradeAnswer(65, buildReading({ before: 35, after: 25.1 }))).toBe('blunder');
    expect(gradeMove(buildReading({ before: 80, after: 50 }), undefined, isNever).grade).toBe(
      'blunder',
    );
  });
});

describe('a brilliant move', () => {
  const sharp = { before: 70, after: 70, isBest: true, bestOtherMove: 60 };

  it('gives up a piece, whether it is the best move or an excellent one', () => {
    expect(gradeMove(buildReading(sharp), undefined, isAlways).grade).toBe('brilliant');
    const excellent = buildReading({ ...sharp, isBest: false, after: 68 });
    expect(gradeMove(excellent, undefined, isAlways).grade).toBe('brilliant');
    const good = buildReading({ ...sharp, isBest: false, after: 67.9 });
    expect(gradeMove(good, undefined, isAlways).grade).toBe('good');
  });

  it('needs a position not won with another move', () => {
    const reading = buildReading({ ...sharp, before: 85, after: 85 });
    expect(gradeMove({ ...reading, bestOtherMove: 79.9 }, undefined, isAlways).grade).toBe(
      'brilliant',
    );
    expect(gradeMove({ ...reading, bestOtherMove: 80 }, undefined, isAlways).grade).toBe('best');
  });

  it('does not leave him worse', () => {
    expect(gradeSacrificeAt(50)).toBe('brilliant');
    expect(gradeSacrificeAt(49.9)).toBe('best');
  });

  it('does not leave him worse by an excellent move either', () => {
    const reading = buildReading({ before: 51, after: 49.5, bestOtherMove: 51 });
    expect(gradeMove(reading, undefined, isAlways).grade).toBe('excellent');
  });

  it('looks for a sacrifice only when one could count', () => {
    const isSacrifice = vi.fn(isAlways);
    gradeMove(buildReading({ before: 60, after: 40 }), undefined, isSacrifice);
    gradeMove(buildReading({ before: 40, after: 40 }), undefined, isSacrifice);
    expect(isSacrifice).not.toHaveBeenCalled();
  });
});

describe('a great move', () => {
  it('is the best one, when each other move loses 10 points', () => {
    expect(gradeGap(50)).toBe('great');
    expect(gradeGap(50.1)).toBe('best');
    expect(gradeGap(50, false)).toBe('excellent');
  });

  it('is not the only legal move, which is best and never brilliant', () => {
    const forced = buildReading({ before: 60, after: 60, isBest: true, bestOtherMove: null });
    expect(gradeMove(forced, undefined, isNever).grade).toBe('best');
    expect(gradeMove(forced, undefined, isAlways).grade).toBe('best');
  });
});

describe('the readings of a move', () => {
  const screened = [
    { readerPercent: 52, bestUci: 'e2e4' },
    { readerPercent: 53, bestUci: 'c7c5' },
    { readerPercent: 58, bestUci: 'g1f3' },
    { readerPercent: null, bestUci: null },
  ];

  it('read the chances of the side that moved', () => {
    expect(readScreenedMove(GAME, screened, 0, 41)).toEqual({
      before: 52,
      after: 53,
      isBest: true,
      bestOtherMove: 41,
    });
    expect(readScreenedMove(GAME, screened, 1, 41)).toEqual({
      before: 47,
      after: 42,
      isBest: false,
      bestOtherMove: 47,
    });
  });

  it('read no loss where the engine gave no score', () => {
    const lateScore = [...screened.slice(0, 2), ...screened.slice(3), ...screened.slice(0, 1)];
    const unread = { before: 100, after: 100, isBest: false, bestOtherMove: 100 };
    expect(readScreenedMove(GAME, lateScore, 2, null)).toEqual(unread);
    expect(readScreenedMove(GAME, screened, 2, null)).toEqual(unread);
    expect(readScreenedMove(GAME, screened, 3, null)).toEqual(unread);
    expect(readScreenedMove(GAME, screened, 4, null)).toEqual(unread);
  });

  it('come from the comparison of every move', () => {
    const evaluations = [
      { moveUci: 'e2e4', winningPercent: 60 },
      { moveUci: 'd2d4', winningPercent: 45 },
      { moveUci: 'a2a3', winningPercent: 40 },
    ];
    expect(readComparedMove(evaluations, 'e2e4', null)).toEqual({
      before: 60,
      after: 60,
      isBest: true,
      bestOtherMove: 45,
    });
    expect(readComparedMove(evaluations, 'd2d4', null)).toEqual({
      before: 60,
      after: 45,
      isBest: false,
      bestOtherMove: 60,
    });
    const tied = [
      { moveUci: 'd2d4', winningPercent: 60 },
      { moveUci: 'e2e4', winningPercent: 60 },
    ];
    expect(readComparedMove(tied, 'e2e4', null)).toMatchObject({ before: 60, isBest: true });
    expect(readComparedMove(evaluations, 'h2h4', null)).toBeNull();
    expect(readComparedMove(evaluations.slice(0, 1), 'e2e4', null)).toEqual({
      before: 60,
      after: 60,
      isBest: true,
      bestOtherMove: null,
    });
  });

  it('take the other moves from the search of all of them, once it was made', () => {
    const twoMoves = [
      { moveUci: 'e2e4', winningPercent: 60 },
      { moveUci: 'd2d4', winningPercent: 45 },
    ];
    const best = { before: 60, after: 60, isBest: true };
    expect(readComparedMove(twoMoves, 'e2e4', 58)).toEqual({ ...best, bestOtherMove: 58 });
    expect(readComparedMove(twoMoves.slice(0, 1), 'e2e4', 65)).toEqual({
      ...best,
      bestOtherMove: 65,
    });
    expect(readComparedMove(twoMoves, 'e2e4', 65)).toEqual({
      before: 65,
      after: 60,
      isBest: false,
      bestOtherMove: 65,
    });
  });
});

describe('the searches a game needs', () => {
  it('compare every move of the reader that fell, and two moves of the opponent', () => {
    const screened = [
      { readerPercent: 50, bestUci: 'd2d4' },
      { readerPercent: 30, bestUci: 'c7c5' },
      { readerPercent: 60, bestUci: 'b1c3' },
      { readerPercent: 40, bestUci: 'b8c6' },
    ];
    expect(listComparisons(GAME, screened, 0)).toEqual([
      { ply: 0, movesUci: [] },
      { ply: 2, movesUci: [] },
      { ply: 1, movesUci: ['c7c5', 'e7e5'] },
    ]);
    const unread = [
      { readerPercent: 50, bestUci: 'd2d4' },
      { readerPercent: null, bestUci: null },
      { readerPercent: 60, bestUci: 'b1c3' },
    ];
    expect(listComparisons(GAME, unread, 0)).toEqual([]);
    const bestPlayed = screened.map((position) => ({ ...position, bestUci: 'e7e5' }));
    expect(listComparisons(GAME, bestPlayed, 0).at(-1)).toEqual({ ply: 1, movesUci: ['e7e5'] });
    expect(listComparisons(GAME, screened, 1).map(({ ply }) => ply)).toEqual([2, 1]);
    expect(
      listComparisons(
        { ...GAME, readerSide: 'black' },
        [{ readerPercent: null, bestUci: null }],
        0,
      ),
    ).toEqual([]);
  });

  it('read the other moves of a best move played out of the book, from 10 points', () => {
    expect(listSharpPlies(GAME, buildLevelScreening(50), 0)).toEqual([0, 1]);
    expect(listSharpPlies(GAME, buildLevelScreening(50), 1)).toEqual([1]);
    expect(listSharpPlies(GAME, buildLevelScreening(10), 0)).toEqual([0, 1]);
    expect(listSharpPlies(GAME, buildLevelScreening(9.9), 0)).toEqual([1]);
  });

  it('read further a move of the opponent that lost 2 points or less, out of the book', () => {
    const comparisons = [
      { ply: 0, movesUci: [] },
      { ply: 1, movesUci: ['c7c5', 'e7e5'] },
    ];
    const listFurther = (percent: number, bookPlies = 1) => {
      const evaluations = [
        { moveUci: 'c7c5', winningPercent: 60 },
        { moveUci: 'e7e5', winningPercent: percent },
        { moveUci: 'e2e4', winningPercent: 60 },
      ];
      const evaluationsByPly = new Map([0, 1].map((ply) => [ply, evaluations]));
      return listPliesToReadFurther(GAME, comparisons, evaluationsByPly, bookPlies);
    };
    expect(listFurther(60, 0)).toEqual([1]);
    expect(listFurther(58)).toEqual([1]);
    expect(listFurther(57.9)).toEqual([]);
    expect(listFurther(60, 2)).toEqual([]);
    expect(listPliesToReadFurther(GAME, comparisons, new Map(), 0)).toEqual([]);
    const unread = new Map([[1, [{ moveUci: 'c7c5', winningPercent: 60 }]]]);
    expect(listPliesToReadFurther(GAME, comparisons, unread, 0)).toEqual([]);
  });

  it('list every legal move but the one played', () => {
    const fen = '7k/8/8/8/8/8/P7/K7 w - - 0 1';
    expect(listOtherMoves(fen, 'a1b1').toSorted()).toEqual(['a1b2', 'a2a3', 'a2a4']);
  });
});

describe('gradeGame', () => {
  const fallen = { readerPercent: 100, bestUci: 'h5f7' };
  const screened = [
    ...SCHOLAR_MATE_UCI.slice(0, 5).map((bestUci) => ({ readerPercent: 50, bestUci })),
    { readerPercent: 50, bestUci: 'g7g6' },
    { readerPercent: 0, bestUci: 'h5f7' },
    { readerPercent: 0, bestUci: null },
  ];
  const comparison = [
    { moveUci: 'g7g6', winningPercent: 50 },
    { moveUci: 'g8f6', winningPercent: 0 },
  ];

  it('gives each move of both sides one grade, and a replay to the blunder of the reader', () => {
    const { grades, blunders } = gradeGame({
      game: { movesUci: SCHOLAR_MATE_UCI, readerSide: 'black' },
      screened,
      evaluationsByPly: new Map([[5, comparison]]),
      bestOtherMoveByPly: new Map([[6, { moveUci: 'c4f7', winningPercent: 40 }]]),
      confirmationsByPly: new Map(),
    });
    expect(grades.map(({ grade }) => grade)).toEqual([
      'best',
      'best',
      'best',
      'best',
      'best',
      'blunder',
      'great',
    ]);
    expect(blunders.map(({ ply, kind }) => [ply, kind])).toEqual([[5, 'blunder']]);
  });

  it('gives the opponent no replay', () => {
    const { grades, blunders } = gradeGame({
      game: { movesUci: SCHOLAR_MATE_UCI, readerSide: 'white' },
      screened: [...screened.slice(0, 6), fallen, fallen],
      evaluationsByPly: new Map([[5, comparison]]),
      bestOtherMoveByPly: new Map(),
      confirmationsByPly: new Map(),
    });
    expect(grades[5]).toEqual({ grade: 'blunder', loss: 50 });
    expect(blunders).toEqual([]);
  });

  it('grades a compared move on every other move once they were read', () => {
    const gradeWith = (bestOtherMoveByPly: GameReadings['bestOtherMoveByPly']) =>
      gradeGame({
        game: { movesUci: SCHOLAR_MATE_UCI, readerSide: 'white' },
        screened: [...screened.slice(0, 6), fallen, fallen],
        evaluationsByPly: new Map([[5, [{ moveUci: 'g8f6', winningPercent: 50 }]]]),
        bestOtherMoveByPly,
        confirmationsByPly: new Map(),
      }).grades[5]?.grade;
    expect(gradeWith(new Map())).toBe('best');
    expect(gradeWith(new Map([[5, { moveUci: 'g7g6', winningPercent: 0 }]]))).toBe('great');
  });

  it('reads the error of the opponent just before a miss', () => {
    const missed = gradeGame({
      game: { movesUci: SCHOLAR_MATE_UCI.slice(0, 6), readerSide: 'black' },
      screened: [
        ...screened.slice(0, 4),
        { readerPercent: 50, bestUci: 'g1f3' },
        { readerPercent: 90, bestUci: 'g7g6' },
        { readerPercent: 50, bestUci: null },
      ],
      evaluationsByPly: new Map([
        [
          5,
          [
            { moveUci: 'g7g6', winningPercent: 90 },
            { moveUci: 'g8f6', winningPercent: 50 },
          ],
        ],
      ]),
      bestOtherMoveByPly: new Map(),
      confirmationsByPly: new Map(),
    });
    expect(missed.grades[4]?.grade).toBe('blunder');
    expect(missed.blunders.map(({ kind }) => kind)).toEqual(['miss']);
  });

  it('finds a sacrifice on the board of the game', () => {
    const legal = ['e2e4', 'e7e5', 'g1f3', 'd7d6', 'f1c4', 'c8g4', 'b1c3', 'g7g6', 'f3e5'];
    const { grades } = gradeGame({
      game: { movesUci: legal, readerSide: 'white' },
      screened: [...legal, null].map((bestUci) => ({ readerPercent: 60, bestUci })),
      evaluationsByPly: new Map(),
      bestOtherMoveByPly: new Map([[8, { moveUci: 'd2d4', winningPercent: 50 }]]),
      confirmationsByPly: new Map(),
    });
    expect(grades.at(-1)?.grade).toBe('brilliant');
  });
});

function evaluate(moveUci: string, winningPercent: number): MoveEvaluation {
  return { moveUci, winningPercent };
}

describe('the gap of a great move', () => {
  const readings = {
    game: GAME,
    screened: buildLevelScreening(50),
    evaluationsByPly: new Map(),
    bestOtherMoveByPly: new Map([
      [0, evaluate('d2d4', 40)],
      [1, evaluate('c7c5', 40.1)],
      [2, evaluate('b1c3', 0)],
    ]),
  };

  function gradeWith(confirmation: MoveEvaluation[]) {
    return gradeGame({ ...readings, confirmationsByPly: new Map([[0, confirmation]]) }).grades[0];
  }

  it('is confirmed for the best move alone, from 10 points', () => {
    expect(listGapsToConfirm(readings)).toEqual([{ ply: 0, movesUci: ['e2e4', 'd2d4'] }]);
    expect(listGapsToConfirm({ ...readings, bestOtherMoveByPly: new Map() })).toEqual([]);
  });

  it('is not confirmed again where every move was compared in one search', () => {
    const evaluationsByPly = new Map([[0, [evaluate('e2e4', 60), evaluate('d2d4', 20)]]]);
    const compared = { ...readings, evaluationsByPly, bestOtherMoveByPly: new Map() };
    expect(listGapsToConfirm(compared)).toEqual([]);
    expect(gradeGame({ ...compared, confirmationsByPly: new Map() }).grades[0]?.grade).toBe(
      'great',
    );
  });

  it('comes from the search that held both moves, whatever the two before said', () => {
    const best = { grade: 'best', loss: 0 };
    const great = { grade: 'great', loss: 0 };
    expect(gradeWith([evaluate('e2e4', 70), evaluate('d2d4', 60)])).toEqual(great);
    expect(gradeWith([evaluate('e2e4', 70), evaluate('d2d4', 60.1)])).toEqual(best);
    expect(gradeWith([evaluate('d2d4', 71), evaluate('e2e4', 70)])).toEqual(best);
    expect(gradeWith([evaluate('e2e4', 70)])).toEqual(great);
    expect(gradeWith([evaluate('d2d4', 70)])).toEqual(great);
    expect(gradeWith([])).toEqual(great);
  });
});
