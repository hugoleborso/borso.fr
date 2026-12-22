import { describe, expect, it } from 'vitest';
import { buildPuzzleCard } from './puzzle-cards.core';
import type { Puzzle } from './puzzle-document.core';

const WHITE_MOVES_FIRST: Puzzle = {
  puzzleId: '0000D',
  fen: '5rk1/1p3ppp/pq3b2/8/8/1P1Q1N2/P4PPP/3R2K1 w - - 2 27',
  movesUci: ['d3d6', 'f8d8', 'd6d8', 'f6d8'],
  rating: 1460,
  theme: 'fork',
};
const BLACK_MOVES_FIRST: Puzzle = {
  puzzleId: 'QDmxW',
  fen: '8/8/8/7p/5PkP/8/6K1/8 b - - 0 93',
  movesUci: ['g4h4', 'g2f3'],
  rating: 1396,
  theme: 'zugzwang',
};

// @FollowsBlueprint test-pure-unit
describe('buildPuzzleCard', () => {
  it('asks Black to find the solution once White has moved', () => {
    expect(buildPuzzleCard('tactics', WHITE_MOVES_FIRST)).toEqual({
      cardId: 'tactic:0000D',
      skill: 'tactics',
      rating: 1460,
      board: {
        fen: WHITE_MOVES_FIRST.fen,
        orientation: 'black',
        introMoveUci: 'd3d6',
        arePiecesHidden: false,
      },
      steps: [
        {
          kind: 'moves',
          prompt: { kind: 'key', key: 'puzzles.prompt.black' },
          solutionUci: ['f8d8', 'd6d8', 'f6d8'],
          acceptedFirstMovesUci: ['f8d8'],
          feedback: null,
        },
      ],
      explanation: { kind: 'key', key: 'puzzles.theme.fork' },
      sourceUrl: 'https://lichess.org/training/0000D',
    });
  });

  it('asks White to find the solution of an endgame problem once Black has moved', () => {
    expect(buildPuzzleCard('endgames', BLACK_MOVES_FIRST)).toMatchObject({
      cardId: 'endgame:QDmxW',
      skill: 'endgames',
      board: { orientation: 'white', introMoveUci: 'g4h4' },
      steps: [{ prompt: { kind: 'key', key: 'puzzles.prompt.white' }, solutionUci: ['g2f3'] }],
      explanation: { kind: 'key', key: 'puzzles.theme.zugzwang' },
    });
  });
});
