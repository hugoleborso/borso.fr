import { describe, expect, it } from 'vitest';
import type { GameAnalysisProgress } from './game-analysis.types';
import {
  type BlunderView,
  describeBookExit,
  findBlunderPosition,
  isAnalysisRunning,
  listBlundersOutOfBook,
  listBlunderViews,
  listGameStepSquares,
  listGameSteps,
  selectAnsweredCardIds,
  selectArrowMoves,
  selectGamePageState,
  selectGameStep,
  selectPositionFen,
} from './game-page.core';
import { buildAnalysis, buildBlunder, buildPlayedGame, SCHOLAR_MATE_UCI } from './games.test-utils';

const FEN_AFTER_QH5 = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3';
const NONE_ANSWERED = new Set<string>();
const ANSWERED = new Set(['blunder:chesscom-live-1001-5', 'blunder:chesscom-live-1001-0']);
const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function listViews(answered: ReadonlySet<string>): BlunderView[] {
  return listBlunderViews(buildPlayedGame(), buildAnalysis(), answered);
}

// @FollowsBlueprint test-pure-unit
describe('the steps of a game', () => {
  const steps = listGameSteps(SCHOLAR_MATE_UCI);

  it('numbers each move and names it in both languages', () => {
    expect(listGameSteps(SCHOLAR_MATE_UCI).map((step) => step.notation.en)).toEqual([
      '1.\u00A0e4',
      '1...\u00A0e5',
      '2.\u00A0Bc4',
      '2...\u00A0Nc6',
      '3.\u00A0Qh5',
      '3...\u00A0Nf6',
      '4.\u00A0Qxf7#',
    ]);
    expect(steps[5]?.notation.fr).toBe('3...\u00A0Cf6');
    expect(steps[4]).toMatchObject({ fen: FEN_AFTER_QH5, fromSquare: 'd1', toSquare: 'h5' });
  });

  it('starts before the first move', () => {
    expect(selectGameStep(steps, 0)).toBeNull();
    expect(selectPositionFen(steps, 0)).toBe(STARTING_FEN);
    expect(selectGameStep(steps, 5)).toBe(steps[4]);
    expect(selectPositionFen(steps, 5)).toBe(FEN_AFTER_QH5);
  });

  it('marks the two squares of the last move', () => {
    expect(listGameStepSquares(selectGameStep(steps, 1))).toEqual(['e2', 'e4']);
    expect(listGameStepSquares(null)).toEqual([]);
  });
});

describe('listBlunderViews', () => {
  it('names the move played and the better one, once answered', () => {
    expect(listBlunderViews(buildPlayedGame(), buildAnalysis(), ANSWERED)).toEqual([
      {
        ply: 5,
        played: { en: '3...\u00A0Nf6', fr: '3...\u00A0Cf6' },
        better: { uci: 'g7g6', notation: { en: 'g6', fr: 'g6' } },
        isHurried: false,
      },
    ]);
  });

  it('hides the better move of a blunder that waits', () => {
    const [view] = listBlunderViews(buildPlayedGame(), buildAnalysis(), NONE_ANSWERED);
    expect(view).toMatchObject({ played: { en: '3...\u00A0Nf6' }, better: null });
  });

  it.each(['recalled', 'missed'] as const)('counts a %s answer as answered', (outcome) => {
    const events = [{ cardId: 'blunder:chesscom-live-1001-5', outcome }];
    const answered = selectAnsweredCardIds(events);
    expect(listBlunderViews(buildPlayedGame(), buildAnalysis(), answered)[0]?.better?.uci).toBe(
      'g7g6',
    );
  });

  it('numbers a move of White with one dot', () => {
    const analysis = buildAnalysis({
      blunders: [buildBlunder({ ply: 0, fen: STARTING_FEN, playedUci: 'g1f3', bestUci: 'e2e4' })],
    });
    expect(listBlunderViews(buildPlayedGame(), analysis, ANSWERED)[0]).toMatchObject({
      played: { en: '1.\u00A0Nf3', fr: '1.\u00A0Cf3' },
      better: { uci: 'e2e4', notation: { en: 'e4', fr: 'e4' } },
    });
  });

  it('says which one was hurried, and shows its better move though never asked', () => {
    const hurried = buildPlayedGame({ clockSecondsByPly: [60, 60, 50, 9, 40, 5, 30] });
    expect(listBlunderViews(hurried, buildAnalysis(), NONE_ANSWERED)[0]).toMatchObject({
      better: { uci: 'g7g6' },
      isHurried: true,
    });
  });

  it('is empty for a game not analysed', () => {
    expect(listBlunderViews(buildPlayedGame(), undefined, ANSWERED)).toEqual([]);
  });
});

describe('listBlundersOutOfBook', () => {
  const views = listBlunderViews(buildPlayedGame(), buildAnalysis(), new Set());

  it('leaves out the moves the book holds', () => {
    expect(listBlundersOutOfBook(views, { grades: [] }, 5)).toEqual(views);
    expect(listBlundersOutOfBook(views, { grades: [] }, 6)).toEqual([]);
  });

  it('keeps each one of a game analysed before the grades', () => {
    expect(listBlundersOutOfBook(views, buildAnalysis(), 6)).toEqual(views);
    expect(listBlundersOutOfBook(views, undefined, 6)).toEqual(views);
  });
});

describe('describeBookExit', () => {
  const steps = listGameSteps(SCHOLAR_MATE_UCI);

  it('names the move that left the book and the moves that stayed in it', () => {
    const moves = ['g7g6', 'd8e7'];
    const view = describeBookExit({ ply: 5, by: 'reader', moves }, steps, []);
    expect(view).toEqual({
      ply: 5,
      by: 'reader',
      move: { en: '3...\u00A0Nf6', fr: '3...\u00A0Cf6' },
      moves,
      movesText: { en: '3...\u00A0g6, Qe7', fr: '3...\u00A0g6, De7' },
    });
    expect(selectArrowMoves([], view, 5)).toEqual(moves);
    expect(selectArrowMoves([], view, 4)).toEqual([]);
  });

  it('names the last book move when the book ends, and nothing to play instead', () => {
    expect(describeBookExit({ ply: 5, by: 'book-end', moves: [] }, steps, [])).toEqual({
      ply: 5,
      by: 'book-end',
      move: { en: '3.\u00A0Qh5', fr: '3.\u00A0Dh5' },
      moves: [],
      movesText: null,
    });
  });

  it('says nothing without an exit', () => {
    expect(describeBookExit(null, steps, [])).toBeNull();
    expect(describeBookExit({ ply: 5, by: 'reader', moves: [] }, [], [])).toBeNull();
    expect(selectArrowMoves([], null, 5)).toEqual([]);
  });

  it('shows no book move while the same move waits as a blunder', () => {
    const waiting = listViews(NONE_ANSWERED);
    const view = describeBookExit({ ply: 5, by: 'reader', moves: ['d8e7'] }, steps, waiting);
    expect(view).toMatchObject({ move: { en: '3...\u00A0Nf6' }, moves: [], movesText: null });
    expect(selectArrowMoves(waiting, view, 5)).toEqual([]);
  });

  it('shows the book moves when the blunder that waits is another move', () => {
    const waiting = listViews(NONE_ANSWERED);
    const view = describeBookExit({ ply: 3, by: 'reader', moves: ['g8f6'] }, steps, waiting);
    expect(selectArrowMoves(waiting, view, 3)).toEqual(['g8f6']);
  });

  it('draws the better move of an answered blunder, and keeps the book moves in the text', () => {
    const answered = listViews(ANSWERED);
    const view = describeBookExit({ ply: 5, by: 'reader', moves: ['d8e7'] }, steps, answered);
    expect(selectArrowMoves(answered, view, 5)).toEqual(['g7g6']);
    expect(view?.movesText?.en).toBe('3...\u00A0Qe7');
  });

  it('keeps the better move of an answered blunder off the other positions', () => {
    const answered = listViews(ANSWERED);
    const view = describeBookExit({ ply: 3, by: 'reader', moves: ['g8f6'] }, steps, answered);
    expect(selectArrowMoves(answered, view, 3)).toEqual(['g8f6']);
    expect(selectArrowMoves(answered, view, 4)).toEqual([]);
  });
});

describe('findBlunderPosition', () => {
  const [view] = listBlunderViews(buildPlayedGame(), buildAnalysis(), ANSWERED);
  const blunders = [3, 8, 14].flatMap((ply) => (view === undefined ? [] : [{ ...view, ply }]));

  it.each([
    [0, null, 3],
    [3, null, 8],
    [8, 3, 14],
    [10, 8, 14],
    [14, 8, null],
    [20, 14, null],
  ])('from position %i, goes back to %s and on to %s', (position, previous, next) => {
    expect(findBlunderPosition(blunders, position, 'previous')).toBe(previous);
    expect(findBlunderPosition(blunders, position, 'next')).toBe(next);
  });
});

describe('selectGamePageState', () => {
  const [toReplay] = listBlunderViews(buildPlayedGame(), buildAnalysis(), ANSWERED);
  const running: GameAnalysisProgress = {
    status: 'running',
    gameId: 'this-game',
    doneGames: 0,
    totalGames: 1,
    donePositions: 0,
    totalPositions: 8,
  };

  it.each([
    [[false], 'to-replay'],
    [[true, false], 'to-replay'],
    [[true], 'nothing-to-replay'],
    [[], 'nothing-to-replay'],
  ] as const)('offers to replay as soon as one blunder has a card: %o', (hurries, state) => {
    const blunders = hurries.flatMap((isHurried): BlunderView[] =>
      toReplay === undefined ? [] : [{ ...toReplay, isHurried }],
    );
    const idle: GameAnalysisProgress = { ...running, status: 'idle', gameId: null };
    expect(selectGamePageState('this-game', blunders, idle, false)).toBe(state);
  });

  it('says what the new analysis of a game analysed before is doing', () => {
    const another = { ...running, gameId: 'another' };
    expect(selectGamePageState('this-game', [], running, false)).toBe('running');
    expect(selectGamePageState('this-game', [], another, true)).toBe('next-in-line');
    expect(selectGamePageState('this-game', [], another, false)).toBe('nothing-to-replay');
    const failed: GameAnalysisProgress = { ...running, status: 'failed' };
    expect(selectGamePageState('this-game', [], failed, true)).toBe('failed');
  });

  it('tells a running analysis from the other states', () => {
    expect(isAnalysisRunning('running')).toBe(true);
    expect(isAnalysisRunning('next-in-line')).toBe(false);
  });

  it.each([
    [running, false, 'running'],
    [{ ...running, gameId: 'another' }, true, 'next-in-line'],
    [{ ...running, gameId: 'another' }, false, 'not-analysed'],
    [{ ...running, status: 'failed' }, true, 'failed'],
    [{ ...running, status: 'failed' }, false, 'not-analysed'],
    [{ ...running, status: 'stopped' }, true, 'not-analysed'],
    [{ ...running, status: 'idle' }, false, 'not-analysed'],
  ] as const)('reads %o, asked here %s, as %s', (progress, isAsked, state) => {
    expect(selectGamePageState('this-game', null, progress, isAsked)).toBe(state);
  });
});
