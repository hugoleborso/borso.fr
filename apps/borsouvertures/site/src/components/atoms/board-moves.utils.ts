import { Chess, type Move, SQUARES, validateFen } from 'chess.js';
import { isWaitingForOpponent, type MovableSide } from './board-gesture.utils';
import { listPieceSlides, readPieces } from './board-slides.utils';

export interface BoardTarget {
  square: string;
  isCapture: boolean;
  isPromotion: boolean;
}

export interface PlayedSquares {
  fromSquare: string;
  toSquare: string;
}

const POSITION_FIELD_COUNT = 2;
const CASTLING_FIELD_INDEX = 2;

interface CastlingOnTheRook {
  right: string;
  colour: string;
  landingSquare: string;
  path: readonly string[];
}

// @FollowsBlueprint core-lookup-table
const CASTLING_BY_KING_AND_ROOK_SQUARES: Readonly<Record<string, CastlingOnTheRook>> = {
  e1h1: { right: 'K', colour: 'w', landingSquare: 'g1', path: ['f1', 'g1'] },
  e1a1: { right: 'Q', colour: 'w', landingSquare: 'c1', path: ['b1', 'c1', 'd1'] },
  e8h8: { right: 'k', colour: 'b', landingSquare: 'g8', path: ['f8', 'g8'] },
  e8a8: { right: 'q', colour: 'b', landingSquare: 'c8', path: ['b8', 'c8', 'd8'] },
};

function openGame(fen: string): Chess | null {
  return validateFen(fen).ok ? new Chess(fen) : null;
}

function listLegalMovesFrom(fen: string, fromSquare: string): Move[] {
  const game = openGame(fen);
  const square = SQUARES.find((candidate) => candidate === fromSquare);
  return game === null || square === undefined ? [] : game.moves({ square, verbose: true });
}

function readPositionFields(fen: string): string {
  return String(fen.split(' ', POSITION_FIELD_COUNT));
}

// @FollowsBlueprint utils-pure-module
export function listLegalTargets(fen: string, fromSquare: string): BoardTarget[] {
  const targetBySquare = new Map<string, BoardTarget>();
  for (const move of listLegalMovesFrom(fen, fromSquare)) {
    targetBySquare.set(move.to, {
      square: move.to,
      isCapture: move.captured !== undefined,
      isPromotion: move.promotion !== undefined,
    });
  }
  return [...targetBySquare.values()];
}

export function selectQueuedLandingSquare(
  fen: string,
  fromSquare: string,
  toSquare: string,
): string {
  const castling = CASTLING_BY_KING_AND_ROOK_SQUARES[`${fromSquare}${toSquare}`];
  if (castling === undefined) return toSquare;
  const { right, colour, landingSquare, path } = castling;
  const hasRight = fen.split(' ')[CASTLING_FIELD_INDEX]?.includes(right) === true;
  const pieces = readPieces(fen);
  const isBlocked = path.some((square) => pieces.get(square)?.startsWith(colour) === true);
  return hasRight && !isBlocked ? landingSquare : toSquare;
}

export function selectLandingSquare(fen: string, fromSquare: string, toSquare: string): string {
  const landingSquare = selectQueuedLandingSquare(fen, fromSquare, toSquare);
  const isLegal = listLegalTargets(fen, fromSquare).some(({ square }) => square === landingSquare);
  return isLegal ? landingSquare : toSquare;
}

export function locateLanding(
  fen: string,
  fromSquare: string,
  aimedSquare: string,
  movableSide: MovableSide,
): string {
  const select = isWaitingForOpponent(fen, movableSide)
    ? selectQueuedLandingSquare
    : selectLandingSquare;
  return select(fen, fromSquare, aimedSquare);
}

export function listCheckedKingSquares(fen: string): string[] {
  const game = openGame(fen);
  if (game === null || !game.inCheck()) return [];
  return game.findPiece({ type: 'k', color: game.turn() });
}

export function findPlayedSquares(previousFen: string | null, fen: string): PlayedSquares | null {
  // Stryker disable next-line ConditionalExpression: equivalent mutant, listPieceSlides finds no slide from a null position, so no move is found and the answer is null too.
  if (previousFen === null) return null;
  const position = readPositionFields(fen);
  const move = listPieceSlides(previousFen, fen)
    .flatMap(({ fromSquare }) => listLegalMovesFrom(previousFen, fromSquare))
    .find((candidate) => readPositionFields(candidate.after) === position);
  return move === undefined ? null : { fromSquare: move.from, toSquare: move.to };
}

export function selectHeardMove<Move>(
  move: Move,
  isMoveAccepted: boolean,
  isMoveSoundOn: boolean,
): Move | null {
  return isMoveAccepted && isMoveSoundOn ? move : null;
}
