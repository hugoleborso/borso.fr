import { memo } from 'react';
import type { PieceRenderObject } from 'react-chessboard';
import { slidePieceIn } from '@/lib/board-motion.setup';

interface BoardPieceProps {
  square: string;
  drawPiece: PieceRenderObject[string];
}

// @FollowsBlueprint atom-plain
export const BoardPiece = memo(function BoardPiece({ square, drawPiece }: BoardPieceProps) {
  return (
    <div ref={slidePieceIn} data-board-piece className="relative size-full">
      {drawPiece({ square })}
    </div>
  );
});
