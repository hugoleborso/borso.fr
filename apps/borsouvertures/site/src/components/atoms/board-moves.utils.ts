import { Chess, type Move, SQUARES, validateFen } from 'chess.js';
import { listPieceSlides } from './board-slides.utils';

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
const CASTLED_KING_FILE_BY_ROOK_FILE: Readonly<Record<string, string>> = { a: 'c', h: 'g' };

function openGame(fen: string): Chess | null {
  return validateFen(fen).ok ? new Chess(fen) : null;
}

function listLegalMovesFrom(fen: string, fromSquare: string): Move[] {
  const game = openGame(fen);
  const square = SQUARES.find((candidate) => candidate === fromSquare);
  return game === null || square === undefined ? [] : game.moves({ square, verbose: true });
}

function readPositionFields(fen: string): string {
  return fen.split(' ').slice(0, POSITION_FIELD_COUNT).join(' ');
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

export function selectLandingSquare(fen: string, fromSquare: string, toSquare: string): string {
  const castledFile = CASTLED_KING_FILE_BY_ROOK_FILE[toSquare.charAt(0)];
  const kingRank = fromSquare.charAt(1);
  const isOnTheKingRank = toSquare.charAt(1) === kingRank;
  if (castledFile === undefined || !isOnTheKingRank) return toSquare;
  const castled = listLegalMovesFrom(fen, fromSquare)
    .filter((move) => move.isKingsideCastle() || move.isQueensideCastle())
    .find((move) => move.to === `${castledFile}${kingRank}`);
  return castled?.to ?? toSquare;
}

export function listCheckedKingSquares(fen: string): string[] {
  const game = openGame(fen);
  if (game === null || !game.inCheck()) return [];
  return game.findPiece({ type: 'k', color: game.turn() });
}

export function findPlayedSquares(previousFen: string | null, fen: string): PlayedSquares | null {
  if (previousFen === null) return null;
  const position = readPositionFields(fen);
  const move = listPieceSlides(previousFen, fen)
    .flatMap(({ fromSquare }) => listLegalMovesFrom(previousFen, fromSquare))
    .find((candidate) => readPositionFields(candidate.after) === position);
  return move === undefined ? null : { fromSquare: move.from, toSquare: move.to };
}
