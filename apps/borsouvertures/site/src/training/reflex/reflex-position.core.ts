import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { uciFromSquare, uciPromotion, uciToSquare } from '@/openings/uciSquare.utils';

export interface ReflexPosition {
  puzzleId: string;
  checksSan: string[];
  capturesSan: string[];
  squaresInDanger: string[];
}

export const MAXIMUM_REFLEX_COUNT = 6;

const COLUMN_SEPARATOR = ',';
const WORD_SEPARATOR = ' ';
const CHECK_SAN_SUFFIXES = ['+', '#'];
const CAPTURE_SAN_MARK = 'x';
const PROMOTION_SAN_MARK = '=';
const TURN_FIELD = 1;
const EN_PASSANT_FIELD = 3;
const NO_EN_PASSANT = '-';

export const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: Number.POSITIVE_INFINITY,
};

const PAWN_VALUE = PIECE_VALUES.p;
const VALUE_BY_SAN_LETTER = new Map([
  ['N', PIECE_VALUES.n],
  ['B', PIECE_VALUES.b],
  ['R', PIECE_VALUES.r],
  ['Q', PIECE_VALUES.q],
  ['K', PIECE_VALUES.k],
]);

const OPPONENT_COLOR: Record<Color, Color> = { w: 'b', b: 'w' };

export function readTakerValue(san: string): number {
  return VALUE_BY_SAN_LETTER.get(san.charAt(0)) ?? PAWN_VALUE;
}

function splitWords(text: string): string[] {
  return text.split(WORD_SEPARATOR).filter((word) => word.length > 0);
}

function playUci(fen: string, uci: string): Chess {
  const game = new Chess(fen);
  game.move({ from: uciFromSquare(uci), to: uciToSquare(uci), promotion: uciPromotion(uci) });
  return game;
}

function listOpponentMovesSan(game: Chess): string[] {
  const fields = game.fen().split(WORD_SEPARATOR);
  fields[TURN_FIELD] = OPPONENT_COLOR[game.turn()];
  fields[EN_PASSANT_FIELD] = NO_EN_PASSANT;
  return new Chess(fields.join(WORD_SEPARATOR)).moves();
}

function isInDanger(
  game: Chess,
  square: Square,
  piece: PieceSymbol,
  opponentMovesSan: readonly string[],
): boolean {
  const isDefended = game.isAttacked(square, game.turn());
  return opponentMovesSan.some((san) => {
    const isTaking = san.includes(`${CAPTURE_SAN_MARK}${square}`);
    return isTaking && (!isDefended || readTakerValue(san) < PIECE_VALUES[piece]);
  });
}

function listSquaresInDanger(game: Chess): string[] {
  const opponentMovesSan = listOpponentMovesSan(game);
  return game
    .board()
    .flat()
    .filter((piece) => piece !== null)
    .filter((piece) => isInDanger(game, piece.square, piece.type, opponentMovesSan))
    .map((piece) => piece.square)
    .toSorted();
}

// @FollowsBlueprint core-projection
export function findReflexPosition(
  puzzleId: string,
  fen: string,
  opponentMoveUci: string,
): ReflexPosition | null {
  const game = playUci(fen, opponentMoveUci);
  if (game.isCheck()) return null;
  const movesSan = game.moves();
  if (movesSan.some((san) => san.includes(PROMOTION_SAN_MARK))) return null;
  return {
    puzzleId,
    checksSan: movesSan
      .filter((san) => CHECK_SAN_SUFFIXES.some((suffix) => san.endsWith(suffix)))
      .toSorted(),
    capturesSan: movesSan.filter((san) => san.includes(CAPTURE_SAN_MARK)).toSorted(),
    squaresInDanger: listSquaresInDanger(game),
  };
}

export function isWorthCounting(position: ReflexPosition): boolean {
  const counts = [
    position.checksSan.length,
    position.capturesSan.length,
    position.squaresInDanger.length,
  ];
  return (
    counts.every((count) => count <= MAXIMUM_REFLEX_COUNT) &&
    counts.filter((count) => count > 0).length > 1 &&
    counts.some((count) => count > 1)
  );
}

export function formatReflexPosition(position: ReflexPosition): string {
  return [
    position.puzzleId,
    position.checksSan.join(WORD_SEPARATOR),
    position.capturesSan.join(WORD_SEPARATOR),
    position.squaresInDanger.join(WORD_SEPARATOR),
  ].join(COLUMN_SEPARATOR);
}

export function parseReflexPosition(text: string): ReflexPosition {
  const [puzzleId, checks, captures, squares] = text.split(COLUMN_SEPARATOR);
  return {
    puzzleId: String(puzzleId),
    checksSan: splitWords(String(checks)),
    capturesSan: splitWords(String(captures)),
    squaresInDanger: splitWords(String(squares)),
  };
}
