import { describe, expect, it } from 'vitest';
import { canPieceReach } from './board-reach.utils';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'];
const SQUARES = FILES.flatMap((file) => RANKS.map((rank) => `${file}${rank}`));

function nameReachedSquares(pieceType: string, fromSquare: string): string {
  return SQUARES.filter((square) => canPieceReach(pieceType, fromSquare, square)).join(' ');
}

// @FollowsBlueprint test-pure-unit
describe('the squares a piece could reach on an empty board', () => {
  it('moves a pawn forward and sideways to a capture, two steps from its start only', () => {
    expect(nameReachedSquares('wP', 'e2')).toBe('d3 e3 e4 f3');
    expect(nameReachedSquares('wP', 'e3')).toBe('d4 e4 f4');
    expect(nameReachedSquares('bP', 'd7')).toBe('c6 d5 d6 e6');
    expect(nameReachedSquares('bP', 'd6')).toBe('c5 d5 e5');
  });

  it('moves a knight, a bishop, a rook and a queen their own way', () => {
    expect(nameReachedSquares('wN', 'g1')).toBe('e2 f3 h3');
    expect(nameReachedSquares('bB', 'b1')).toBe('a2 c2 d3 e4 f5 g6 h7');
    expect(nameReachedSquares('wR', 'a1')).toBe('a2 a3 a4 a5 a6 a7 a8 b1 c1 d1 e1 f1 g1 h1');
    expect(nameReachedSquares('bQ', 'a1')).toBe(
      'a2 a3 a4 a5 a6 a7 a8 b1 b2 c1 c3 d1 d4 e1 e5 f1 f6 g1 g7 h1 h8',
    );
  });

  it('moves a king one step, and two along its first rank to castle', () => {
    expect(nameReachedSquares('wK', 'e1')).toBe('c1 d1 d2 e2 f1 f2 g1');
    expect(nameReachedSquares('bK', 'e8')).toBe('c8 d7 d8 e7 f7 f8 g8');
    expect(nameReachedSquares('wK', 'e2')).toBe('d1 d2 d3 e1 e3 f1 f2 f3');
  });

  it('reaches nothing with an unknown piece', () => {
    expect(nameReachedSquares('wX', 'e2')).toBe('');
  });
});
