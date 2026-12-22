import type { PositionKey } from '@domain/position-key.core';

export interface ReplayPosition {
  readonly board: string;
  readonly isWhiteToMove: boolean;
  readonly castling: string;
  readonly enPassantSquare: string;
  readonly halfmoveClock: number;
  readonly fullmoveNumber: number;
}

const EMPTY = '.';
const NONE = '-';
const EMPTY_RUNS = /\.+/g;
const CHARACTERS_PER_RANK = 9;
const CODE_OF_FILE_A = 97;
const CODE_OF_RANK_EIGHT = 56;
const SQUARE_LENGTH = 2;
const SQUARE_PAIR_LENGTH = 4;
const DOUBLE_STEP_LENGTH = CHARACTERS_PER_RANK + CHARACTERS_PER_RANK;

const LOST_CASTLING_BY_SQUARE: ReadonlyMap<string, RegExp> = new Map([
  ['e1', /[KQ]/g],
  ['h1', /K/g],
  ['a1', /Q/g],
  ['e8', /[kq]/g],
  ['h8', /k/g],
  ['a8', /q/g],
]);

const ROOK_STEP_BY_KING_MOVE: ReadonlyMap<string, readonly [string, string]> = new Map([
  ['Ke1g1', ['h1', 'f1']],
  ['Ke1c1', ['a1', 'd1']],
  ['ke8g8', ['h8', 'f8']],
  ['ke8c8', ['a8', 'd8']],
]);

export const START_POSITION: ReplayPosition = {
  board: 'rnbqkbnr/pppppppp/......../......../......../......../PPPPPPPP/RNBQKBNR',
  isWhiteToMove: true,
  castling: 'KQkq',
  enPassantSquare: NONE,
  halfmoveClock: 0,
  fullmoveNumber: 1,
};

function locateSquare(square: string): number {
  return (
    (CODE_OF_RANK_EIGHT - square.charCodeAt(1)) * CHARACTERS_PER_RANK +
    square.charCodeAt(0) -
    CODE_OF_FILE_A
  );
}

function placePiece(board: string, index: number, piece: string): string {
  return board.slice(0, index) + piece + board.slice(index + 1);
}

export function formatReplayKey(position: ReplayPosition): PositionKey {
  const placement = position.board.replace(EMPTY_RUNS, (run) => String(run.length));
  const turn = position.isWhiteToMove ? 'w' : 'b';
  return `${placement} ${turn} ${position.castling} ${position.enPassantSquare}`;
}

export function formatReplayFen(position: ReplayPosition): string {
  return `${formatReplayKey(position)} ${String(position.halfmoveClock)} ${String(position.fullmoveNumber)}`;
}

function dropCastlingOfSquare(castling: string, square: string): string {
  const lost = LOST_CASTLING_BY_SQUARE.get(square);
  return lost === undefined ? castling : castling.replace(lost, '');
}

function dropLostCastling(castling: string, departure: string, arrival: string): string {
  const kept = dropCastlingOfSquare(dropCastlingOfSquare(castling, departure), arrival);
  return kept === '' ? NONE : kept;
}

function moveCastlingRook(board: string, kingMove: string): string {
  const rookStep = ROOK_STEP_BY_KING_MOVE.get(kingMove);
  if (rookStep === undefined) return board;
  const from = locateSquare(rookStep[0]);
  const lifted = placePiece(board, from, EMPTY);
  return placePiece(lifted, locateSquare(rookStep[1]), board.charAt(from));
}

function selectPlacedPiece(piece: string, promotion: string): string {
  if (promotion === '') return piece;
  return piece === 'P' ? promotion.toUpperCase() : promotion;
}

function isBesidePawn(board: string, index: number, pawn: string): boolean {
  return board.charAt(index - 1) === pawn || board.charAt(index + 1) === pawn;
}

// @FollowsBlueprint core-decision
export function applyReplayMove(position: ReplayPosition, uci: string): ReplayPosition {
  const departure = uci.slice(0, SQUARE_LENGTH);
  const arrival = uci.slice(SQUARE_LENGTH, SQUARE_PAIR_LENGTH);
  const fromIndex = locateSquare(departure);
  const toIndex = locateSquare(arrival);
  const piece = position.board.charAt(fromIndex);
  const isPawn = piece === 'P' || piece === 'p';
  const isOnEmptySquare = position.board.charAt(toIndex) === EMPTY;
  const isEnPassant = isPawn && isOnEmptySquare && !arrival.startsWith(departure.charAt(0));
  const lifted = placePiece(position.board, fromIndex, EMPTY);
  const cleared = isEnPassant
    ? placePiece(lifted, locateSquare(`${arrival.charAt(0)}${departure.charAt(1)}`), EMPTY)
    : lifted;
  const placed = placePiece(
    cleared,
    toIndex,
    selectPlacedPiece(piece, uci.slice(SQUARE_PAIR_LENGTH)),
  );
  const board = moveCastlingRook(placed, `${piece}${departure}${arrival}`);
  const isDoubleStep = isPawn && Math.abs(fromIndex - toIndex) === DOUBLE_STEP_LENGTH;
  const enemyPawn = position.isWhiteToMove ? 'p' : 'P';
  const crossedSquare = `${arrival.charAt(0)}${position.isWhiteToMove ? '3' : '6'}`;
  return {
    board,
    isWhiteToMove: !position.isWhiteToMove,
    castling: dropLostCastling(position.castling, departure, arrival),
    enPassantSquare: isDoubleStep && isBesidePawn(board, toIndex, enemyPawn) ? crossedSquare : NONE,
    halfmoveClock: isPawn || !isOnEmptySquare ? 0 : position.halfmoveClock + 1,
    fullmoveNumber: position.fullmoveNumber + (position.isWhiteToMove ? 0 : 1),
  };
}
