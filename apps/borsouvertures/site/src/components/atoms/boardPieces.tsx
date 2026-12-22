import type { TFunction } from 'i18next';
import type { CSSProperties, ReactNode } from 'react';
import type { PieceRenderObject } from 'react-chessboard';
import { namePieceVariable } from '@/theme/piece-sets.utils';

type PieceRenderProps = Parameters<PieceRenderObject[string]>[0];

// @FollowsBlueprint core-label-key
export const PIECE_LABEL_KEY_BY_TYPE = {
  wP: 'board.piece.white-pawn',
  wN: 'board.piece.white-knight',
  wB: 'board.piece.white-bishop',
  wR: 'board.piece.white-rook',
  wQ: 'board.piece.white-queen',
  wK: 'board.piece.white-king',
  bP: 'board.piece.black-pawn',
  bN: 'board.piece.black-knight',
  bB: 'board.piece.black-bishop',
  bR: 'board.piece.black-rook',
  bQ: 'board.piece.black-queen',
  bK: 'board.piece.black-king',
} as const;

const PIECE_LABEL_STYLE: CSSProperties = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
};

export function drawPiece(pieceType: string): ReactNode {
  return (
    <span
      data-drawn-piece=""
      className="block w-full aspect-square bg-contain bg-center bg-no-repeat"
      style={{ backgroundImage: `var(${namePieceVariable(pieceType)})` }}
    />
  );
}

// @FollowsBlueprint component-lookup-table
export function buildNamedPieces(translate: TFunction): PieceRenderObject {
  return Object.fromEntries(
    Object.entries(PIECE_LABEL_KEY_BY_TYPE).map(([pieceType, labelKey]) => [
      pieceType,
      (props?: PieceRenderProps) => (
        <>
          {drawPiece(pieceType)}
          <span style={PIECE_LABEL_STYLE}>{translate(labelKey, { square: props?.square })}</span>
        </>
      ),
    ]),
  );
}
