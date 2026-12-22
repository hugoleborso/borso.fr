import { Chess } from 'chess.js';

function playSanMoves(board: Chess, movesSan: readonly string[]): string[] {
  return movesSan.map((san) => board.move(san).lan);
}

// @FollowsBlueprint core-parse-untrusted
export function convertSanMoves(movesSan: readonly string[]): string[] | null {
  try {
    return playSanMoves(new Chess(), movesSan);
  } catch {
    return null;
  }
}
