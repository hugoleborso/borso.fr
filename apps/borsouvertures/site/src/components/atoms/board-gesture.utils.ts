import type { Side } from '@/state/persistedState.utils';

export type BoardMover = Side | 'both' | 'none';

export type MovableSide = Side | 'none';

const BLACK_TURN_FIELD = 'b';

export function readSideToMove(fen: string): Side {
  return fen.split(' ')[1] === BLACK_TURN_FIELD ? 'black' : 'white';
}

// @FollowsBlueprint utils-pure-module
export function selectMovableSide(fen: string, mover: BoardMover): MovableSide {
  return mover === 'both' ? readSideToMove(fen) : mover;
}

export function isPieceMovable(pieceType: string, movableSide: MovableSide): boolean {
  return movableSide !== 'none' && pieceType.startsWith(movableSide.charAt(0));
}

export function isWaitingForOpponent(fen: string, movableSide: MovableSide): boolean {
  return movableSide !== 'none' && movableSide !== readSideToMove(fen);
}
