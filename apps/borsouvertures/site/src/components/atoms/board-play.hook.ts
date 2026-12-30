import { useState } from 'react';
import type { ChessboardOptions } from 'react-chessboard';
import { returnHeldPiece } from '@/lib/board-motion.setup';
import { playMoveSound } from '@/lib/move-sound.setup';
import type { Side } from '@/state/persistedState.utils';
import {
  type BoardMover,
  isPieceMovable,
  type MovableSide,
  selectMovableSide,
} from './board-gesture.utils';
import {
  type BoardLanding,
  type BoardPointerState,
  type BoardPointerStep,
  buildBoardPointerState,
  type FenTrail,
  followFen,
  isPieceGrabbable,
  isQueuedMoveDue,
  listAimedSquares,
  type PromotionPiece,
  selectCurrentPointerState,
  selectDragStartState,
  selectDropStep,
  selectLanding,
  selectPressState,
  selectPromotionStep,
  selectQueuedStep,
  selectRightPressState,
  selectRightReleaseState,
  selectTapStep,
} from './board-interaction.utils';
import { selectHeardMove } from './board-moves.utils';
import { type BoardPointer, useBoardPointer } from './board-pointer.hook';
import { type DroppedPiece, listShownSlides, type PieceSlide } from './board-slides.utils';

export interface BoardPlayOptions {
  fen: string;
  orientation: Side;
  mover: BoardMover;
  isMoveSoundOn: boolean;
  onMove: (uci: string) => boolean;
  onQueuedMove: (uci: string) => boolean;
  onSquareTap: (square: string) => void;
}

type BoardEvents = Pick<
  ChessboardOptions,
  | 'canDragPiece'
  | 'onPieceDrag'
  | 'onPieceDrop'
  | 'onSquareClick'
  | 'onSquareMouseDown'
  | 'onSquareMouseUp'
>;

interface BoardPlay {
  previousFen: string | null;
  movableSide: MovableSide;
  pointer: BoardPointerState;
  slides: PieceSlide[];
  boardPointer: BoardPointer;
  events: BoardEvents;
  isQueuedMoveReady: boolean;
  playQueuedMove: () => void;
  choosePromotion: (piece: PromotionPiece) => void;
  cancelPromotion: () => void;
}

const NO_SQUARE = '';
const SECONDARY_MOUSE_BUTTON = 2;

// @FollowsBlueprint hook-stateless-callback
export function useBoardPlay({
  fen,
  orientation,
  mover,
  isMoveSoundOn,
  onMove,
  onQueuedMove,
  onSquareTap,
}: BoardPlayOptions): BoardPlay {
  const [storedTrail, setTrail] = useState<FenTrail>({ previousFen: null, fen });
  const trail = followFen(storedTrail, fen);
  const isNewPosition = trail !== storedTrail;
  if (isNewPosition) setTrail(trail);
  const movableSide = selectMovableSide(fen, mover);
  const [storedPointer, setPointer] = useState(() => buildBoardPointerState(fen));
  const pointer = selectCurrentPointerState(storedPointer, trail, movableSide);
  const [dropped, setDropped] = useState<DroppedPiece | null>(null);
  const slides = listShownSlides(trail.previousFen, fen, dropped);

  function isStepPlayed(step: BoardPointerStep, isMoveAccepted = onMove): boolean {
    setPointer(step.state);
    const { move } = step;
    const isAccepted = move !== null && isMoveAccepted(move.uci);
    const heardMove = selectHeardMove(move, isAccepted, isMoveSoundOn);
    if (heardMove !== null) playMoveSound(heardMove.isCapture);
    return isAccepted;
  }

  function landPiece(step: BoardPointerStep): BoardLanding {
    const landing = selectLanding(step, isStepPlayed(step));
    setDropped({ fen, square: landing.square });
    return landing;
  }

  function tapSquare(square: string, isChosenByThisPress: boolean): void {
    onSquareTap(square);
    if (!isChosenByThisPress) isStepPlayed(selectTapStep(pointer, square, movableSide));
  }

  const boardPointer = useBoardPointer({
    orientation,
    selectedSquare: pointer.selectedSquare,
    canGrab: (square) => isPieceGrabbable(fen, square, movableSide),
    listAimedSquares: (fromSquare) => listAimedSquares(pointer, fromSquare, movableSide),
    onPress: (square) => {
      setPointer(selectPressState(pointer, square, movableSide));
    },
    onDragStart: (square) => {
      setPointer(selectDragStartState(pointer, square, movableSide));
    },
    onTap: tapSquare,
    onDrop: (fromSquare, toSquare) =>
      landPiece(selectDropStep(pointer, fromSquare, toSquare, movableSide)),
  });

  return {
    previousFen: trail.previousFen,
    movableSide,
    pointer,
    slides,
    boardPointer,
    events: {
      canDragPiece: ({ piece }) => isPieceMovable(piece.pieceType, movableSide),
      onPieceDrag: ({ square }) => {
        setPointer(selectDragStartState(pointer, square ?? NO_SQUARE, movableSide));
      },
      onPieceDrop: ({ sourceSquare, targetSquare }) => {
        const step = selectDropStep(pointer, sourceSquare, targetSquare, movableSide);
        return landPiece(step).square !== null;
      },
      onSquareClick: ({ square }) => {
        tapSquare(square, false);
      },
      onSquareMouseDown: ({ square }, event) => {
        const isSecondaryButton = event.button === SECONDARY_MOUSE_BUTTON;
        if (isSecondaryButton) setPointer(selectRightPressState(pointer, square));
      },
      onSquareMouseUp: ({ square }, event) => {
        const isSecondaryButton = event.button === SECONDARY_MOUSE_BUTTON;
        if (isSecondaryButton) setPointer(selectRightReleaseState(pointer, square));
      },
    },
    isQueuedMoveReady: isQueuedMoveDue(pointer, movableSide),
    playQueuedMove: () => {
      isStepPlayed(selectQueuedStep(pointer), onQueuedMove);
    },
    choosePromotion: (piece) => {
      const isPlayed = isStepPlayed(selectPromotionStep(pointer, piece));
      if (!isPlayed) returnHeldPiece();
    },
    cancelPromotion: () => {
      returnHeldPiece();
      setPointer(buildBoardPointerState(fen));
    },
  };
}
