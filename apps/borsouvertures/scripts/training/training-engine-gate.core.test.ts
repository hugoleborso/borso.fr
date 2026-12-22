import { describe, expect, it } from 'vitest';
import {
  buildTrainingGateFinding,
  computeWinningChances,
  formatTrainingGateReport,
  listTrainingMoves,
  type MoveRole,
  type MoveScores,
} from './training-engine-gate.core';
import type { WrittenContent } from './written-content.schema';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const PAWN_FEN = '8/P6k/8/8/8/8/8/K7 w - - 0 1';

function buildText(text: string) {
  return { en: text, fr: text };
}

function isAccepted(role: MoveRole, scores: MoveScores): boolean {
  const move = { cardId: 'strategy:open', role, fen: START_FEN, moveUci: 'e2e4' };
  return buildTrainingGateFinding(move, scores).isAccepted;
}

function buildContent(): WrittenContent {
  const board = { fen: PAWN_FEN, orientation: 'white' as const, rating: 1200 };
  return {
    strategy: [
      {
        id: 'open',
        fen: START_FEN,
        rating: 1300,
        question: buildText('Plan?'),
        plans: [
          { id: 'edge', text: buildText('Edge'), moveUci: 'a2a4' },
          { id: 'centre', text: buildText('Centre'), moveUci: 'e2e4' },
          { id: 'hook', text: buildText('Hook'), moveUci: 'g2g4' },
        ],
        planAnswerId: 'centre',
        reasons: [],
        reasonAnswerId: 'space',
        planFeedback: buildText('Yes.'),
        explanation: buildText('Space.'),
      },
    ],
    endgames: [
      {
        ...board,
        id: 'queen',
        question: buildText('Promote'),
        rule: buildText('Rule'),
        kind: 'move',
        solutionUci: ['a7a8q', 'h7g6', 'a8a7'],
        acceptedFirstMovesUci: ['a7a8q', 'a7a8r'],
      },
      {
        ...board,
        id: 'walk',
        question: buildText('Walk'),
        rule: buildText('Rule'),
        kind: 'move',
        solutionUci: ['a1b2'],
      },
      {
        ...board,
        id: 'result',
        question: buildText('Who wins?'),
        rule: buildText('Rule'),
        kind: 'choice',
        choices: [],
        answerId: 'white',
      },
    ],
  };
}

// @FollowsBlueprint test-pure-unit
describe('computeWinningChances', () => {
  it('is half at a level score and follows the curve on both sides', () => {
    expect(computeWinningChances(0)).toBe(50);
    expect(computeWinningChances(100)).toBeCloseTo(59.1, 1);
    expect(computeWinningChances(-300)).toBeCloseTo(24.89, 1);
  });
});

describe('the verdict on one move', () => {
  it('accepts an answer up to 30 centipawns below the best move', () => {
    const scores = { bestCentipawns: 50, answerCentipawns: 20 };
    expect(isAccepted('answer', { ...scores, moveCentipawns: 20 })).toBe(true);
    expect(isAccepted('answer', { ...scores, moveCentipawns: 19 })).toBe(false);
  });

  it('wants a wrong plan at least 60 centipawns below the answer', () => {
    const scores = { bestCentipawns: 50, answerCentipawns: 40 };
    expect(isAccepted('wrong-plan', { ...scores, moveCentipawns: -20 })).toBe(true);
    expect(isAccepted('wrong-plan', { ...scores, moveCentipawns: -19 })).toBe(false);
  });

  it('wants a wrong plan to lose ten points of winning chances when the answer wins', () => {
    expect(
      isAccepted('wrong-plan', { bestCentipawns: 299, answerCentipawns: 299, moveCentipawns: 230 }),
    ).toBe(true);
    const winning = { bestCentipawns: 300, answerCentipawns: 300 };
    expect(isAccepted('wrong-plan', { ...winning, moveCentipawns: 168 })).toBe(true);
    expect(isAccepted('wrong-plan', { ...winning, moveCentipawns: 171 })).toBe(false);
  });

  it('accepts an endgame move that keeps the winning chances within five points', () => {
    const scores = { bestCentipawns: 200, answerCentipawns: 200 };
    expect(isAccepted('endgame-move', { ...scores, moveCentipawns: 141 })).toBe(true);
    expect(isAccepted('endgame-move', { ...scores, moveCentipawns: 140 })).toBe(false);
  });

  it('takes a loss of exactly ten points as enough, and of exactly five as small', () => {
    const certainWin = { bestCentipawns: 100_000, answerCentipawns: 100_000 };
    const atNinety = 596.734_611_235_013_9;
    expect(computeWinningChances(atNinety)).toBe(90);
    expect(isAccepted('wrong-plan', { ...certainWin, moveCentipawns: atNinety })).toBe(true);
    const level = { bestCentipawns: 0, answerCentipawns: 0 };
    const atFortyFive = -54.499_276_349_821_7;
    expect(computeWinningChances(atFortyFive)).toBe(45);
    expect(isAccepted('endgame-move', { ...level, moveCentipawns: atFortyFive })).toBe(true);
  });

  it('accepts an endgame move that still wins, however far the engine puts the best move', () => {
    const scores = { bestCentipawns: 10_000, answerCentipawns: 10_000 };
    expect(isAccepted('endgame-move', { ...scores, moveCentipawns: 300 })).toBe(true);
    expect(isAccepted('endgame-move', { ...scores, moveCentipawns: 299 })).toBe(false);
  });

  it('keeps the move and its scores beside the verdict', () => {
    const move = {
      cardId: 'strategy:open',
      role: 'answer' as const,
      fen: START_FEN,
      moveUci: 'e2e4',
    };
    const scores = { bestCentipawns: 30, moveCentipawns: 30, answerCentipawns: 30 };
    expect(buildTrainingGateFinding(move, scores)).toEqual({
      ...move,
      ...scores,
      isAccepted: true,
    });
  });
});

describe('listTrainingMoves', () => {
  it('lists the answer of a strategy card before its wrong plans, then the reader moves of endgames', () => {
    const strategy = { cardId: 'strategy:open', fen: START_FEN };
    expect(listTrainingMoves(buildContent(), null)).toEqual([
      { ...strategy, role: 'answer', moveUci: 'e2e4' },
      { ...strategy, role: 'wrong-plan', moveUci: 'a2a4' },
      { ...strategy, role: 'wrong-plan', moveUci: 'g2g4' },
      { cardId: 'endgame:queen', role: 'endgame-move', fen: PAWN_FEN, moveUci: 'a7a8q' },
      {
        cardId: 'endgame:queen',
        role: 'endgame-move',
        fen: 'Q7/8/6k1/8/8/8/8/K7 w - - 1 2',
        moveUci: 'a8a7',
      },
      { cardId: 'endgame:queen', role: 'endgame-move', fen: PAWN_FEN, moveUci: 'a7a8r' },
      { cardId: 'endgame:walk', role: 'endgame-move', fen: PAWN_FEN, moveUci: 'a1b2' },
    ]);
  });

  it('keeps one card when it is named', () => {
    const moves = listTrainingMoves(buildContent(), 'endgame:walk');
    expect(moves.map((move) => move.moveUci)).toEqual(['a1b2']);
  });

  it('lists nothing while no file is written', () => {
    expect(listTrainingMoves({}, null)).toEqual([]);
  });
});

describe('formatTrainingGateReport', () => {
  it('names each refused move with its scores, then counts', () => {
    const move = { cardId: 'strategy:open', fen: START_FEN, moveUci: 'g2g4' };
    const scores = { bestCentipawns: 30, moveCentipawns: -10, answerCentipawns: 25 };
    expect(
      formatTrainingGateReport([
        buildTrainingGateFinding({ ...move, role: 'wrong-plan' }, scores),
        buildTrainingGateFinding(
          { ...move, role: 'wrong-plan' },
          { ...scores, moveCentipawns: -90 },
        ),
      ]),
    ).toEqual([
      'strategy:open: wrong-plan g2g4 scores -10, the answer 25, the best move 30',
      '2 moves checked at depth 18, 1 refused',
    ]);
  });
});
