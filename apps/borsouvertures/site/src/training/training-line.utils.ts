import { Chess, type Move } from 'chess.js';

export interface PlayedLineMove {
  fenAfter: string;
  san: string;
  isCheckmate: boolean;
}

export type LineMove = Pick<PlayedLineMove, 'fenAfter' | 'san'>;

const CHECKMATE_SUFFIX = '#';
const FROM_SLICE_END = 2;
const TO_SLICE_END = 4;

function findLegalMove(fen: string, uci: string): Move | null {
  try {
    return new Chess(fen).move({
      from: uci.slice(0, FROM_SLICE_END),
      to: uci.slice(FROM_SLICE_END, TO_SLICE_END),
      promotion: uci.slice(TO_SLICE_END),
    });
  } catch {
    return null;
  }
}

// @FollowsBlueprint utils-pure-module
export function playLineMove(fen: string, uci: string): PlayedLineMove | null {
  const move = findLegalMove(fen, uci);
  if (move === null) return null;
  return {
    fenAfter: move.after,
    san: move.san,
    isCheckmate: move.san.endsWith(CHECKMATE_SUFFIX),
  };
}

export function selectFenAfterMove(fen: string, uci: string | null | undefined): string {
  return playLineMove(fen, String(uci))?.fenAfter ?? fen;
}

export function listLineMoves(fen: string, movesUci: readonly string[]): LineMove[] {
  const moves: LineMove[] = [];
  movesUci.reduce((position, uci) => {
    const move = playLineMove(position, uci) ?? { fenAfter: position, san: uci };
    moves.push({ san: move.san, fenAfter: move.fenAfter });
    return move.fenAfter;
  }, fen);
  return moves;
}

export function describeLine(fen: string, movesUci: readonly string[]): string {
  return listLineMoves(fen, movesUci)
    .map(({ san }) => san)
    .join(' ');
}
