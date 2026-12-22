import { describe, expect, it } from 'vitest';
import type { GameAnalysisProgress } from './game-analysis.types';
import {
  type BlunderView,
  findBlunderPosition,
  isAnalysisRunning,
  listBlunderViews,
  listGameStepSquares,
  listGameSteps,
  selectGamePageState,
  selectGameStep,
  selectPositionFen,
} from './game-page.core';
import { buildAnalysis, buildBlunder, buildPlayedGame, SCHOLAR_MATE_UCI } from './games.test-utils';

const FEN_AFTER_QH5 = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3';
const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

// @FollowsBlueprint test-pure-unit
describe('the steps of a game', () => {
  const steps = listGameSteps(SCHOLAR_MATE_UCI);

  it('numbers each move and names it in both languages', () => {
    expect(steps.map((step) => step.notation.en)).toEqual([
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
  it('names the move played and the better one', () => {
    expect(listBlunderViews(buildPlayedGame(), buildAnalysis())).toEqual([
      {
        ply: 5,
        betterUci: 'g7g6',
        played: { en: '3...\u00A0Nf6', fr: '3...\u00A0Cf6' },
        better: { en: 'g6', fr: 'g6' },
        isHurried: false,
      },
    ]);
  });

  it('numbers a move of White with one dot', () => {
    const analysis = buildAnalysis({
      blunders: [buildBlunder({ ply: 0, fen: STARTING_FEN, playedUci: 'g1f3', bestUci: 'e2e4' })],
    });
    expect(listBlunderViews(buildPlayedGame(), analysis)[0]).toMatchObject({
      played: { en: '1.\u00A0Nf3', fr: '1.\u00A0Cf3' },
      better: { en: 'e4', fr: 'e4' },
    });
  });

  it('says which one was hurried', () => {
    const hurried = buildPlayedGame({ clockSecondsByPly: [60, 60, 50, 9, 40, 5, 30] });
    expect(listBlunderViews(hurried, buildAnalysis())[0]?.isHurried).toBe(true);
  });

  it('is empty for a game not analysed', () => {
    expect(listBlunderViews(buildPlayedGame(), undefined)).toEqual([]);
  });
});

describe('findBlunderPosition', () => {
  const [view] = listBlunderViews(buildPlayedGame(), buildAnalysis());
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
  const [toReplay] = listBlunderViews(buildPlayedGame(), buildAnalysis());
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
    expect(selectGamePageState('this-game', blunders, running, false)).toBe(state);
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
