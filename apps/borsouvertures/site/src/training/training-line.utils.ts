import { Chess, type Move, validateFen } from 'chess.js';

export interface PlayedLineMove {
  fenAfter: string;
  san: string;
  isCheckmate: boolean;
}

const CHECKMATE_SUFFIX = '#';

function listLegalMoves(fen: string): Move[] {
  return validateFen(fen).ok ? new Chess(fen).moves({ verbose: true }) : [];
}

// @FollowsBlueprint utils-pure-module
export function playLineMove(fen: string, uci: string): PlayedLineMove | null {
  const move = listLegalMoves(fen).find((legal) => legal.lan === uci);
  if (move === undefined) return null;
  return {
    fenAfter: move.after,
    san: move.san,
    isCheckmate: move.san.endsWith(CHECKMATE_SUFFIX),
  };
}

export function selectFenAfterMove(fen: string, uci: string | null): string {
  return playLineMove(fen, String(uci))?.fenAfter ?? fen;
}

export function describeLine(fen: string, movesUci: readonly string[]): string {
  const words: string[] = [];
  movesUci.reduce((position, uci) => {
    const move = playLineMove(position, uci);
    words.push(move?.san ?? uci);
    return move?.fenAfter ?? position;
  }, fen);
  return words.join(' ');
}
