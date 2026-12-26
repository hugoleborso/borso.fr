import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { isPieceSacrificed } from './piece-sacrifice.core';

function readFenAfter(movesText: string): string {
  const game = new Chess();
  if (movesText !== '') for (const san of movesText.split(' ')) game.move(san);
  return game.fen();
}

// @FollowsBlueprint test-pure-unit
describe('isPieceSacrificed', () => {
  it.each([
    ['a queen left to a bishop', 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6', 'f3e5'],
    ['a knight for a pawn', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5', 'g5f7'],
    [
      'a queen given on the back rank',
      'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7',
      'b3b8',
    ],
  ])('sees %s', (_label, movesText, uci) => {
    expect(isPieceSacrificed(readFenAfter(movesText), uci)).toBe(true);
  });

  it.each([
    ['an even trade of a bishop for a knight', 'e4 e5 Nf3 Nc6 Bb5 a6', 'b5c6'],
    ['a recapture', 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6', 'd7c6'],
    ['a pawn left to be taken', 'e4 e5', 'f2f4'],
    ['a quiet move', '', 'g1f3'],
    ['a bishop put where only a defended square is taken', 'e4 e5 Nf3 Nc6', 'f1b5'],
  ])('does not see one in %s', (_label, movesText, uci) => {
    expect(isPieceSacrificed(readFenAfter(movesText), uci)).toBe(false);
  });

  it('is no sacrifice when every move loses the piece', () => {
    expect(isPieceSacrificed('7k/8/8/8/8/1p6/8/N1K5 w - - 0 1', 'c1b1')).toBe(false);
    expect(isPieceSacrificed('6k1/8/8/8/8/2q5/8/R6K w - - 0 1', 'h1h2')).toBe(true);
    expect(isPieceSacrificed('6k1/8/8/8/8/8/6q1/R6K w - - 0 1', 'h1g2')).toBe(false);
  });

  it('is no sacrifice when a pinned queen is lost whatever he plays', () => {
    const pinned = '2k5/1b6/8/8/8/8/6Q1/7K w - - 0 1';
    expect(isPieceSacrificed(pinned, 'h1g1')).toBe(false);
    expect(isPieceSacrificed(pinned, 'g2b7')).toBe(false);
  });

  it('takes with the cheapest piece first, wherever it stands', () => {
    const queenBehindPawn = '3q3k/8/8/4p3/8/4PN2/8/7K w - - 0 1';
    const queenUnderPawn = '7k/8/8/4p3/8/4PN2/7K/q7 w - - 0 1';
    expect(isPieceSacrificed(queenBehindPawn, 'f3d4')).toBe(true);
    expect(isPieceSacrificed(queenUnderPawn, 'f3d4')).toBe(true);
  });

  it('reads each square alone, whatever a cheaper piece takes elsewhere', () => {
    expect(isPieceSacrificed('3r1k2/8/8/1p6/P7/8/8/3Q3K w - - 0 1', 'd1d4')).toBe(true);
  });

  it('is no sacrifice when taking the piece would cost more', () => {
    expect(isPieceSacrificed('3q3k/8/8/8/8/4PN2/8/7K w - - 0 1', 'f3d4')).toBe(false);
  });

  it('counts what the move itself takes, and what a pawn becomes', () => {
    expect(isPieceSacrificed('3r3k/8/8/8/8/8/3q4/3R3K w - - 0 1', 'd1d2')).toBe(false);
    expect(isPieceSacrificed('1r5k/P7/8/8/8/8/8/7K w - - 0 1', 'a7b8q')).toBe(false);
    expect(isPieceSacrificed('2r4k/1P6/8/8/8/8/8/7K w - - 0 1', 'b7b8q')).toBe(false);
  });
});
