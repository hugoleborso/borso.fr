import type { PieceSymbol } from 'chess.js';

const SQUARE_PATTERN = /^[a-h][1-8]$/;
const FROM_SLICE_END = 2;
const TO_SLICE_END = 4;

type Square = string;

export function isSquare(value: string): boolean {
  return SQUARE_PATTERN.test(value);
}

// @FollowsBlueprint utils-pure-module
export function toSquare(value: string): Square {
  if (!isSquare(value)) throw new Error(`Invalid square: ${value}`);
  return value;
}

export function isPromotionPiece(value: string): value is PieceSymbol {
  return value === 'q' || value === 'r' || value === 'b' || value === 'n';
}

export function parsePromotion(value: string): PieceSymbol | undefined {
  return isPromotionPiece(value) ? value : undefined;
}

export function uciFromSquare(uci: string): Square {
  return toSquare(uci.slice(0, FROM_SLICE_END));
}

export function uciToSquare(uci: string): Square {
  return toSquare(uci.slice(FROM_SLICE_END, TO_SLICE_END));
}

export function uciPromotion(uci: string): PieceSymbol | undefined {
  return parsePromotion(uci.slice(TO_SLICE_END));
}
