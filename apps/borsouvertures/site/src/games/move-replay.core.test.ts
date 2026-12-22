import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { replayMoves, selectSideOfPly } from './move-replay.core';

const EN_PASSANT_FIELD = 3;

function readComparableFields(fen: string): string[] {
  return fen.split(' ').filter((_field, index) => index < EN_PASSANT_FIELD);
}

function playSeededGame(seed: number): string[] {
  const board = new Chess();
  const moves: string[] = [];
  let state = seed;
  while (moves.length < 120 && !board.isGameOver()) {
    state = (state * 48_271) % 2_147_483_647;
    const legalMoves = board.moves({ verbose: true });
    const move = legalMoves[state % legalMoves.length];
    if (move === undefined) break;
    board.move(move);
    moves.push(move.lan);
  }
  return moves;
}

// @FollowsBlueprint test-pure-unit
describe('replayMoves', () => {
  it('starts from the first position', () => {
    expect(replayMoves([])).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  });

  it('names the square a pawn jumped over, for one move only', () => {
    expect(replayMoves(['e2e4'])).toBe(
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
    );
    expect(replayMoves(['e2e4', 'c7c5'])).toBe(
      'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6 0 2',
    );
    expect(replayMoves(['e2e3', 'c7c6'])).toBe(
      'rnbqkbnr/pp1ppppp/2p5/8/8/4P3/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
    );
    expect(replayMoves(['a2a4', 'a7a6', 'a1a3'])).toBe(
      'rnbqkbnr/1ppppppp/p7/8/P7/R7/1PPPPPPP/1NBQKBNR b Kkq - 0 2',
    );
  });

  it('takes a pawn in passing', () => {
    expect(replayMoves(['e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6'])).toBe(
      'rnbqkbnr/1pp1pppp/p2P4/8/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 3',
    );
  });

  it('leaves the pawn beside when another piece lands on the jumped square', () => {
    expect(replayMoves(['g1f3', 'a7a6', 'f3e5', 'd7d5', 'e5c6', 'h7h6', 'd2d3', 'e7e5'])).toBe(
      'rnbqkbnr/1pp2pp1/p1N4p/3pp3/8/3P4/PPP1PPPP/RNBQKB1R w KQkq e6 0 5',
    );
    expect(replayMoves(['b1c3', 'a7a6', 'c3b5', 'c7c5', 'b5d6', 'h7h6'])).toBe(
      'rnbqkbnr/1p1pppp1/p2N3p/2p5/8/8/PPPPPPPP/R1BQKBNR w KQkq - 0 4',
    );
    expect(replayMoves(['d1d3', 'a7a5', 'd3a6'])).toBe(
      'rnbqkbnr/1ppppppp/Q7/p7/8/8/PPPPPPPP/RNB1KBNR b KQkq - 0 2',
    );
  });

  it('moves the rook with the king, on both sides and for both colours', () => {
    const kingside = 'g1f3 g8f6 g2g3 g7g6 f1g2 f8g7 e1g1 e8g8'.split(' ');
    expect(replayMoves(kingside)).toBe(
      'rnbq1rk1/ppppppbp/5np1/8/8/5NP1/PPPPPPBP/RNBQ1RK1 w - - 0 5',
    );
    const queenside = 'd2d4 d7d5 b1c3 b8c6 c1f4 c8f5 d1d2 d8d7 e1c1 e8c8'.split(' ');
    expect(replayMoves(queenside)).toBe(
      '2kr1bnr/pppqpppp/2n5/3p1b2/3P1B2/2N5/PPPQPPPP/2KR1BNR w - - 0 6',
    );
  });

  it('drops a castling right once its rook moved or was taken', () => {
    expect(replayMoves(['h2h4', 'h7h5', 'h1h3', 'h8h6']).split(' ')[2]).toBe('Qq');
    expect(replayMoves('g2g3 b7b6 f1g2 b8c6 g2c6 g8f6 c6a8'.split(' ')).split(' ')[2]).toBe('KQk');
  });

  it('promotes on the colour of the pawn', () => {
    const white = 'a2a4 b7b5 a4b5 a7a6 b5a6 h7h6 a6a7 h6h5 a7b8q'.split(' ');
    expect(replayMoves(white)).toBe('rQbqkbnr/2ppppp1/8/7p/8/8/1PPPPPPP/RNBQKBNR b KQkq - 0 5');
    const black = 'h2h3 a7a5 h3h4 a5a4 h4h5 a4a3 h5h6 a3b2 a2a3 b2a1n'.split(' ');
    expect(replayMoves(black)).toBe('rnbqkbnr/1ppppppp/7P/8/8/P7/2PPPPP1/nNBQKBNR w Kkq - 0 6');
  });

  it('agrees with chess.js on whole games', () => {
    for (const seed of [3, 11, 42, 77, 101, 2027]) {
      const moves = playSeededGame(seed);
      const board = new Chess();
      for (const [index, move] of moves.entries()) {
        board.move(move);
        expect(readComparableFields(replayMoves(moves.slice(0, index + 1)))).toEqual(
          readComparableFields(board.fen()),
        );
      }
    }
  });
});

describe('selectSideOfPly', () => {
  it('gives even plies to White', () => {
    expect([0, 1, 2, 3].map((ply) => selectSideOfPly(ply))).toEqual([
      'white',
      'black',
      'white',
      'black',
    ]);
  });
});
