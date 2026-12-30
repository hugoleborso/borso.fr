import type { Side } from '@/state/persistedState.utils';

export interface BoardPoint {
  x: number;
  y: number;
}

export interface BoardBox {
  left: number;
  top: number;
  width: number;
}

export interface SquareCell {
  column: number;
  row: number;
}

const FILES = 'abcdefgh';
const SQUARES_PER_SIDE = 8;
const FULL_BOARD_PERCENT = 100;
const SQUARE_PERCENT = FULL_BOARD_PERCENT / SQUARES_PER_SIDE;
const LAST_INDEX = SQUARES_PER_SIDE - 1;
const HALF = 0.5;
const REACH_OUTSIDE_THE_BOARD = 0.5;
const REACH_AROUND_A_TARGET = 0.2;
const MOUSE_TAP_SLOP_PX = 3;
const FINGER_TAP_SLOP_PX = 8;
const MOUSE = 'mouse';
const PRIMARY_BUTTON = 0;
const TRAILING_CLICK_MS = 100;

function readCellCoordinates(point: BoardPoint, box: BoardBox): BoardPoint {
  const squareWidth = box.width / SQUARES_PER_SIDE;
  return { x: (point.x - box.left) / squareWidth, y: (point.y - box.top) / squareWidth };
}

function isNearTheBoard(coordinate: number): boolean {
  return (
    coordinate >= -REACH_OUTSIDE_THE_BOARD &&
    coordinate <= SQUARES_PER_SIDE + REACH_OUTSIDE_THE_BOARD
  );
}

function selectIndex(coordinate: number): number {
  return Math.min(LAST_INDEX, Math.max(0, Math.floor(coordinate)));
}

function nameSquare({ column, row }: SquareCell, orientation: Side): string {
  const fileIndex = orientation === 'white' ? column : LAST_INDEX - column;
  const rank = orientation === 'white' ? SQUARES_PER_SIDE - row : row + 1;
  return `${FILES.charAt(fileIndex)}${rank}`;
}

// @FollowsBlueprint utils-pure-module
export function locateCell(square: string, orientation: Side): SquareCell {
  const fileIndex = FILES.indexOf(square.charAt(0));
  const rank = Number(square.charAt(1));
  return orientation === 'white'
    ? { column: fileIndex, row: SQUARES_PER_SIDE - rank }
    : { column: LAST_INDEX - fileIndex, row: rank - 1 };
}

export function locateSquare(point: BoardPoint, box: BoardBox, orientation: Side): string | null {
  const { x, y } = readCellCoordinates(point, box);
  if (!isNearTheBoard(x) || !isNearTheBoard(y)) return null;
  return nameSquare({ column: selectIndex(x), row: selectIndex(y) }, orientation);
}

function measureGap(coordinate: number, index: number): number {
  return Math.max(index - coordinate, coordinate - index - 1, 0);
}

export function locateAimedSquare(
  point: BoardPoint,
  box: BoardBox,
  orientation: Side,
  targetSquares: readonly string[],
): string | null {
  const square = locateSquare(point, box, orientation);
  if (selectBoardAim(square, targetSquares) !== null) return square;
  const { x, y } = readCellCoordinates(point, box);
  const [nearest] = targetSquares
    .map((target) => {
      const { column, row } = locateCell(target, orientation);
      return { target, gap: Math.hypot(measureGap(x, column), measureGap(y, row)) };
    })
    .filter(({ gap }) => gap <= REACH_AROUND_A_TARGET)
    .toSorted((first, second) => first.gap - second.gap);
  return nearest?.target ?? square;
}

function hasLeftTapRange(start: BoardPoint, point: BoardPoint, pointerType: string): boolean {
  const slop = pointerType === MOUSE ? MOUSE_TAP_SLOP_PX : FINGER_TAP_SLOP_PX;
  return Math.hypot(point.x - start.x, point.y - start.y) > slop;
}

export function locateSquareCentre(square: string, box: BoardBox, orientation: Side): BoardPoint {
  const { column, row } = locateCell(square, orientation);
  const squareWidth = box.width / SQUARES_PER_SIDE;
  return {
    x: box.left + (column + HALF) * squareWidth,
    y: box.top + (row + HALF) * squareWidth,
  };
}

export function measureShift(start: BoardPoint, end: BoardPoint): BoardPoint {
  return { x: end.x - start.x, y: end.y - start.y };
}

export function isMainPress(isPrimary: boolean, button: number): boolean {
  return isPrimary && button === PRIMARY_BUTTON;
}

export function isTrailingClick(clickedAt: number, releasedAt: number): boolean {
  return clickedAt - releasedAt < TRAILING_CLICK_MS;
}

export function selectBoardAim(
  square: string | null,
  targetSquares: readonly string[],
): string | null {
  return targetSquares.find((target) => target === square) ?? null;
}

export interface PressedSquare {
  start: BoardPoint;
  square: string;
  pointerType: string;
  wasSelected: boolean;
}

export function isDragDue(press: PressedSquare, point: BoardPoint, isOwnPiece: boolean): boolean {
  return isOwnPiece && hasLeftTapRange(press.start, point, press.pointerType);
}

export interface BoardReleaseFacts {
  press: PressedSquare;
  point: BoardPoint;
  box: BoardBox;
  orientation: Side;
  selectedSquare: string | null;
  isOwnPiece: boolean;
  aimedSquares: readonly string[];
}

export interface BoardTap {
  square: string;
  isChosenByThisPress: boolean;
}

export function selectBoardTap(facts: BoardReleaseFacts): BoardTap | null {
  const { press, point, box, orientation, selectedSquare, isOwnPiece, aimedSquares } = facts;
  const isOnPressedSquare = locateSquare(point, box, orientation) === press.square;
  if (!isOnPressedSquare && hasLeftTapRange(press.start, point, press.pointerType)) return null;
  if (isOwnPiece) {
    const isChosenByThisPress = !press.wasSelected && selectedSquare === press.square;
    return { square: press.square, isChosenByThisPress };
  }
  const aimed = locateAimedSquare(press.start, box, orientation, aimedSquares);
  return { square: aimed ?? press.square, isChosenByThisPress: false };
}

export function placeOnSquare(square: string, orientation: Side): { left: string; top: string } {
  const { column, row } = locateCell(square, orientation);
  return { left: `${column * SQUARE_PERCENT}%`, top: `${row * SQUARE_PERCENT}%` };
}
