import type { PieceRenderObject } from 'react-chessboard';
import { BoardPiece } from './BoardPiece';

type PieceRenderProps = Parameters<PieceRenderObject[string]>[0];

const NO_SQUARE = '';

// @FollowsBlueprint component-lookup-table
export function buildMovingPieces(pieces: PieceRenderObject): PieceRenderObject {
  return Object.fromEntries(
    Object.entries(pieces).map(([pieceType, drawPiece]) => [
      pieceType,
      (props?: PieceRenderProps) => (
        <BoardPiece square={props?.square ?? NO_SQUARE} drawPiece={drawPiece} />
      ),
    ]),
  );
}
