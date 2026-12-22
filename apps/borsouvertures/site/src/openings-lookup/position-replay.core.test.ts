import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import {
  applyReplayMove,
  formatReplayFen,
  formatReplayKey,
  START_POSITION,
} from './position-replay.core';

function replay(moves: string): string {
  return formatReplayFen(moves.split(' ').reduce(applyReplayMove, START_POSITION));
}

function replayWithChessJs(moves: string): string {
  const game = new Chess();
  for (const uci of moves.split(' ')) game.move(uci);
  return game.fen();
}

const GAME_BY_RULE = {
  'counts the moves without a capture or a pawn move': 'g1f3 g8f6 f3g1 f6g8 g1f3',
  'restarts the count on a capture': 'g1f3 b8c6 f3e5 c6e5',
  'restarts the count on a pawn move': 'g1f3 g8f6 e2e4',
  'castles both sides on the king side': 'e2e4 e7e5 g1f3 g8f6 f1c4 f8c5 e1g1 e8g8',
  'castles both sides on the queen side': 'd2d4 d7d5 b1c3 b8c6 c1f4 c8f5 d1d2 d8d7 e1c1 e8c8',
  'drops the castling of the rooks that moved': 'a2a4 h7h5 a1a3 h8h6 h2h4 a7a5 h1h3 a8a6',
  'drops the castling of the black king that moved': 'e2e4 e7e5 g1f3 e8e7',
  'drops the castling of the white king that moved': 'e2e4 e7e5 e1e2 g8f6',
  'drops the castling of a captured rook': 'b2b3 g7g6 c1b2 a7a6 b2h8 a6a5 h8f6',
  'takes en passant for White': 'e2e4 a7a6 e4e5 d7d5 e5d6',
  'takes en passant for Black': 'a2a3 d7d5 a3a4 d5d4 e2e4 d4e3',
  'keeps the pawn beside the one that captures': 'e2e4 d7d5 d2d4 a7a6 e4d5',
  'names the en passant square when the pawn beside it is on the left': 'e2e4 a7a6 e4e5 f7f5',
  'names the en passant square when the pawn beside it is on the right': 'e2e4 a7a6 e4e5 d7d5',
  'names the en passant square behind a white pawn': 'a2a3 d7d5 a3a4 d5d4 c2c4',
  'names no en passant square beside a friend': 'e2e4 a7a6 d2d4',
  'names no en passant square after a single step': 'e2e4 d7d5 e4e5 a7a6 a2a3 f7f6',
  'promotes a white pawn': 'a2a4 b7b5 a4b5 a7a6 b5a6 c8b7 a6b7 h7h6 b7a8q',
  'promotes a black pawn to a knight': 'h2h3 g7g5 h3h4 g5h4 g2g3 h4g3 a2a3 g3g2 a3a4 g2h1n',
} as const;

describe('applyReplayMove', () => {
  it.each(Object.entries(GAME_BY_RULE))('%s', (_rule, moves) => {
    expect(replay(moves)).toBe(replayWithChessJs(moves));
  });

  it('leaves the position it started from untouched', () => {
    applyReplayMove(START_POSITION, 'e2e4');
    expect(formatReplayFen(START_POSITION)).toBe(new Chess().fen());
  });
});

describe('formatReplayKey', () => {
  it('keeps the first four fields of the FEN', () => {
    expect(formatReplayKey(applyReplayMove(START_POSITION, 'e2e4'))).toBe(
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -',
    );
  });
});
