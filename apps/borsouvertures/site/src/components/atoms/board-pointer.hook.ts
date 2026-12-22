import { type MouseEvent, type PointerEvent, type RefObject, type TouchEvent, useRef } from 'react';
import {
  followPointer,
  holdPieceOnSquare,
  holdPieceUntilChoice,
  movePieceUnderFinger,
  returnPiece,
  setGrabbing,
  showAim,
} from '@/lib/board-motion.setup';
import type { Side } from '@/state/persistedState.utils';
import type { BoardLanding } from './board-interaction.utils';
import {
  type BoardBox,
  type BoardPoint,
  hasLeftTapRange,
  isMainPress,
  isTapOnSquare,
  isTrailingClick,
  locateAimedSquare,
  locateSquare,
  locateSquareCentre,
  measureShift,
  selectBoardAim,
} from './board-pointer.utils';

interface BoardPress {
  pointerId: number;
  pointerType: string;
  start: BoardPoint;
  square: string;
  wasSelected: boolean;
  draggedPiece: HTMLElement | null;
}

interface BoardPointerOptions {
  orientation: Side;
  selectedSquare: string | null;
  canGrab: (square: string) => boolean;
  listAimedSquares: (fromSquare: string) => readonly string[];
  onPress: (square: string) => void;
  onDragStart: (square: string) => void;
  onTap: (square: string, isChosenByThisPress: boolean) => void;
  onDrop: (fromSquare: string, toSquare: string | null) => BoardLanding;
}

interface BoardPointerHandlers {
  onPointerDownCapture: (event: PointerEvent<HTMLElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLElement>) => void;
  onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
  onMouseDownCapture: (event: MouseEvent<HTMLElement>) => void;
  onTouchStartCapture: (event: TouchEvent<HTMLElement>) => void;
  onClickCapture: (event: MouseEvent<HTMLElement>) => void;
  onContextMenuCapture: (event: MouseEvent<HTMLElement>) => void;
}

export interface BoardPointer {
  aimRef: RefObject<HTMLDivElement | null>;
  handlers: BoardPointerHandlers;
}

const MOUSE = 'mouse';
const NO_SQUARE = '';
const PRIMARY_BUTTON = 0;

function readPoint(event: PointerEvent<HTMLElement>): BoardPoint {
  return { x: event.clientX, y: event.clientY };
}

function readBox(board: HTMLElement): BoardBox {
  return board.getBoundingClientRect();
}

function findPiece(board: HTMLElement, square: string): HTMLElement | null {
  return board.querySelector(`[data-square="${square}"] [data-board-piece]`);
}

// @FollowsBlueprint hook-stateless-callback
export function useBoardPointer({
  orientation,
  selectedSquare,
  canGrab,
  listAimedSquares,
  onPress,
  onDragStart,
  onTap,
  onDrop,
}: BoardPointerOptions): BoardPointer {
  const pressRef = useRef<BoardPress | null>(null);
  const releasedAtRef = useRef(Number.NEGATIVE_INFINITY);
  const aimRef = useRef<HTMLDivElement | null>(null);

  function readPress(event: PointerEvent<HTMLElement>): BoardPress | null {
    return pressRef.current?.pointerId === event.pointerId ? pressRef.current : null;
  }

  function endPress(board: HTMLElement): void {
    pressRef.current = null;
    showAim(aimRef.current, null);
    setGrabbing(board, false);
  }

  function cancelPress(board: HTMLElement, { draggedPiece }: BoardPress): void {
    endPress(board);
    if (draggedPiece !== null) returnPiece(draggedPiece);
  }

  function startDrag(board: HTMLElement, press: BoardPress, point: BoardPoint): HTMLElement | null {
    const isDragDue =
      canGrab(press.square) && hasLeftTapRange(press.start, point, press.pointerType);
    if (!isDragDue) return null;
    setGrabbing(board, true);
    onDragStart(press.square);
    return findPiece(board, press.square);
  }

  function dragPiece(
    press: BoardPress,
    piece: HTMLElement,
    point: BoardPoint,
    box: BoardBox,
  ): void {
    const aimedSquares = listAimedSquares(press.square);
    const aim = selectBoardAim(
      locateAimedSquare(point, box, orientation, aimedSquares),
      aimedSquares,
    );
    const corner = { x: box.left, y: box.top };
    showAim(
      aimRef.current,
      aim === null ? null : measureShift(corner, locateSquareCentre(aim, box, orientation)),
    );
    const home = locateSquareCentre(press.square, box, orientation);
    movePieceUnderFinger(piece, measureShift(home, point));
  }

  function dropPiece(
    press: BoardPress,
    piece: HTMLElement,
    point: BoardPoint,
    box: BoardBox,
  ): void {
    const aimedSquares = listAimedSquares(press.square);
    const landing = onDrop(press.square, locateAimedSquare(point, box, orientation, aimedSquares));
    if (landing.square === null) {
      returnPiece(piece);
      return;
    }
    const hold = landing.isChoiceAsked ? holdPieceUntilChoice : holdPieceOnSquare;
    const home = locateSquareCentre(press.square, box, orientation);
    hold(piece, measureShift(home, locateSquareCentre(landing.square, box, orientation)));
  }

  function tapBoard(press: BoardPress, point: BoardPoint, box: BoardBox): void {
    if (!isTapOnSquare(press, point, locateSquare(point, box, orientation))) return;
    const isOwnPiece = canGrab(press.square);
    if (isOwnPiece) {
      onTap(press.square, !press.wasSelected && selectedSquare === press.square);
      return;
    }
    const aimedSquares = listAimedSquares(selectedSquare ?? NO_SQUARE);
    onTap(locateAimedSquare(press.start, box, orientation, aimedSquares) ?? press.square, false);
  }

  return {
    aimRef,
    handlers: {
      onPointerDownCapture: (event) => {
        if (pressRef.current !== null || !isMainPress(event.isPrimary, event.button)) return;
        event.stopPropagation();
        const board = event.currentTarget;
        const start = readPoint(event);
        const square = locateSquare(start, readBox(board), orientation);
        if (square === null) return;
        followPointer(board, event.pointerId);
        pressRef.current = {
          pointerId: event.pointerId,
          pointerType: event.pointerType,
          start,
          square,
          wasSelected: selectedSquare === square,
          draggedPiece: null,
        };
        onPress(square);
      },
      onPointerMove: (event) => {
        const press = readPress(event);
        if (press === null) return;
        const board = event.currentTarget;
        const point = readPoint(event);
        press.draggedPiece ??= startDrag(board, press, point);
        if (press.draggedPiece !== null) {
          dragPiece(press, press.draggedPiece, point, readBox(board));
        }
      },
      onPointerUp: (event) => {
        const press = readPress(event);
        if (press === null) return;
        const board = event.currentTarget;
        endPress(board);
        releasedAtRef.current = event.timeStamp;
        const point = readPoint(event);
        if (press.draggedPiece === null) tapBoard(press, point, readBox(board));
        else dropPiece(press, press.draggedPiece, point, readBox(board));
      },
      onPointerCancel: (event) => {
        const press = readPress(event);
        if (press !== null) cancelPress(event.currentTarget, press);
      },
      onMouseDownCapture: (event) => {
        const isPrimaryButton = event.button === PRIMARY_BUTTON;
        if (isPrimaryButton) event.preventDefault();
      },
      onTouchStartCapture: (event) => {
        event.stopPropagation();
      },
      onClickCapture: (event) => {
        const isTrailing = isTrailingClick(event.timeStamp, releasedAtRef.current);
        if (isTrailing) event.stopPropagation();
      },
      onContextMenuCapture: (event) => {
        const press = pressRef.current;
        const isMousePress = press?.pointerType === MOUSE;
        if (isMousePress) cancelPress(event.currentTarget, press);
      },
    },
  };
}
