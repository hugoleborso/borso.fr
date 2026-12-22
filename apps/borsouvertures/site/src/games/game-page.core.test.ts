import { describe, expect, it } from 'vitest';
import type { GameAnalysisProgress } from './game-analysis.types';
import {
  type BlunderView,
  buildStepHighlights,
  listBlunderViews,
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
      '1. e4',
      '1... e5',
      '2. Bc4',
      '2... Nc6',
      '3. Qh5',
      '3... Nf6',
      '4. Qxf7#',
    ]);
    expect(steps[5]?.notation.fr).toBe('3... Cf6');
    expect(steps[4]).toMatchObject({ fen: FEN_AFTER_QH5, fromSquare: 'd1', toSquare: 'h5' });
  });

  it('starts before the first move', () => {
    expect(selectGameStep(steps, 0)).toBeNull();
    expect(selectPositionFen(steps, 0)).toBe(STARTING_FEN);
    expect(selectGameStep(steps, 5)).toBe(steps[4]);
    expect(selectPositionFen(steps, 5)).toBe(FEN_AFTER_QH5);
  });

  it('marks the two squares of the last move', () => {
    expect(buildStepHighlights(selectGameStep(steps, 1), 'gold')).toEqual({
      e2: { backgroundColor: 'gold' },
      e4: { backgroundColor: 'gold' },
    });
    expect(buildStepHighlights(null, 'gold')).toEqual({});
  });
});

describe('listBlunderViews', () => {
  it('names the move played, the better one and what it cost', () => {
    expect(listBlunderViews(buildPlayedGame(), buildAnalysis(), new Set())).toEqual([
      {
        ply: 5,
        playedUci: 'g8f6',
        betterUci: 'g7g6',
        played: { en: '3... Nf6', fr: '3... Cf6' },
        better: { en: 'g6', fr: 'g6' },
        cost: 'even-to-loss',
        standing: 'to-replay',
      },
    ]);
  });

  it('numbers a move of White with one dot', () => {
    const analysis = buildAnalysis({
      blunders: [buildBlunder({ ply: 0, fen: STARTING_FEN, playedUci: 'g1f3', bestUci: 'e2e4' })],
    });
    expect(listBlunderViews(buildPlayedGame(), analysis, new Set())[0]).toMatchObject({
      played: { en: '1. Nf3', fr: '1. Cf3' },
      better: { en: 'e4', fr: 'e4' },
    });
  });

  it('says which one was replayed and which one was hurried', () => {
    const recalled = new Set(['blunder:chesscom-live-1001-5'] as const);
    expect(listBlunderViews(buildPlayedGame(), buildAnalysis(), recalled)[0]?.standing).toBe(
      'replayed',
    );
    const hurried = buildPlayedGame({ clockSecondsByPly: [60, 60, 50, 9, 40, 5, 30] });
    expect(listBlunderViews(hurried, buildAnalysis(), recalled)[0]?.standing).toBe('hurried');
  });

  it('is empty for a game not analysed', () => {
    expect(listBlunderViews(buildPlayedGame(), undefined, new Set())).toEqual([]);
  });
});

describe('selectGamePageState', () => {
  const [toReplay] = listBlunderViews(buildPlayedGame(), buildAnalysis(), new Set());
  const running: GameAnalysisProgress = {
    status: 'running',
    gameId: 'this-game',
    doneGames: 0,
    totalGames: 1,
    donePositions: 0,
    totalPositions: 8,
  };

  function listBlundersStanding(...standings: BlunderView['standing'][]): BlunderView[] {
    return standings.flatMap((standing) =>
      toReplay === undefined ? [] : [{ ...toReplay, standing }],
    );
  }

  it.each([
    [['to-replay'], 'to-replay'],
    [['hurried', 'replayed'], 'to-replay'],
    [['hurried'], 'nothing-to-replay'],
    [[], 'nothing-to-replay'],
  ] as const)('offers to replay as soon as one blunder has a card: %o', (standings, state) => {
    expect(
      selectGamePageState('this-game', listBlundersStanding(...standings), running, false),
    ).toBe(state);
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
