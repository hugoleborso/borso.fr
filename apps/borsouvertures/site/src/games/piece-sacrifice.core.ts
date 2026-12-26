import { Chess, type PieceSymbol } from 'chess.js';
import { PIECE_VALUES, readTakerValue } from '@/training/reflex/reflex-position.core';

const CAPTURE_PATTERN = /x([a-h][1-8])/g;
const NOTHING_WON = 0;

interface Capture {
  san: string;
  square: string;
}

function measurePiece(piece: PieceSymbol | undefined): number {
  return piece === undefined ? NOTHING_WON : PIECE_VALUES[piece];
}

function listCaptures(game: Chess): Capture[] {
  return game
    .moves()
    .flatMap((san) =>
      [...san.matchAll(CAPTURE_PATTERN)].map(([, square]) => ({ san, square: String(square) })),
    );
}

function measureCaptureGain(game: Chess, square: string): number {
  const [cheapest] = listCaptures(game)
    .filter((capture) => capture.square === square)
    .toSorted((left, right) => readTakerValue(left.san) - readTakerValue(right.san));
  if (cheapest === undefined) return NOTHING_WON;
  const { captured } = game.move(cheapest.san);
  const lostValue = measureCaptureGain(game, square);
  game.undo();
  return Math.max(NOTHING_WON, measurePiece(captured) - lostValue);
}

function isGivingMoreThanItTakes(game: Chess, move: string): boolean {
  const { captured, promotion } = game.move(move);
  const takenValue = measurePiece(captured) + measurePiece(promotion);
  const squares = new Set(listCaptures(game).map(({ square }) => square));
  const isGiving = [...squares].some(
    (square) => measureCaptureGain(game, square) > Math.max(takenValue, PIECE_VALUES.p),
  );
  game.undo();
  return isGiving;
}

// @FollowsBlueprint core-decision
export function isPieceSacrificed(fen: string, uci: string): boolean {
  const game = new Chess(fen);
  if (!isGivingMoreThanItTakes(game, uci)) return false;
  return game.moves().some((san) => !isGivingMoreThanItTakes(game, san));
}
