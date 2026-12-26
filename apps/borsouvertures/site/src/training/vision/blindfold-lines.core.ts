import { Chess } from 'chess.js';
import type { Opening } from '@/openings/types';
import { uciFromSquare, uciPromotion, uciToSquare } from '@/openings/uciSquare.utils';
import {
  applyReplayMove,
  formatReplayFen,
  START_POSITION,
} from '@/openings-lookup/position-replay.core';
import { formatLocalizedMoves } from '@/training/openings/localized-notation.utils';
import { hashText } from '@/training/openings/seeded-order.utils';
import type { LocalizedText } from '@/training/training-card.types';

export interface PlayedLine {
  movesSan: readonly string[];
  movesUci: readonly string[];
  identity: number;
}

export interface HiddenMoves {
  fenBefore: string;
  game: Chess;
  movesUci: readonly string[];
  text: LocalizedText;
  seed: string;
}

export interface BlindfoldLines {
  whole: readonly PlayedLine[];
  endingInCheck: readonly PlayedLine[];
}

const MOVE_SEPARATOR = ' ';
const CHECK_SIGNS = /[#+]/g;
const SHORTEST_LINE = 6;
const SHORTEST_CHECK_LINE = 5;
const MOST_HIDDEN_MOVES = 3;

export function removeCheckSigns(san: string): string {
  return san.replace(CHECK_SIGNS, '');
}

function cutLine(line: PlayedLine, plyCount: number): PlayedLine {
  const movesUci = line.movesUci.slice(0, plyCount);
  return {
    movesSan: line.movesSan.slice(0, plyCount),
    movesUci,
    identity: hashText(movesUci.join(MOVE_SEPARATOR)),
  };
}

function listDistinctLines(lines: readonly PlayedLine[]): PlayedLine[] {
  return [...new Map(lines.map((line) => [line.identity, line])).values()].toSorted(
    (left, right) => left.identity - right.identity,
  );
}

function listLinesEndingInCheck(line: PlayedLine): PlayedLine[] {
  return line.movesSan
    .map((san, plyIndex) => ({ san, plyCount: plyIndex + 1 }))
    .filter(({ san, plyCount }) => san.endsWith('+') && plyCount >= SHORTEST_CHECK_LINE)
    .map(({ plyCount }) => cutLine(line, plyCount));
}

// @FollowsBlueprint core-projection
export function buildBlindfoldLines(openings: readonly Opening[]): BlindfoldLines {
  const lines = openings
    .flatMap((opening) => opening.variations.flatMap((variation) => variation.lines))
    .filter((line) => line.movesUci.length >= SHORTEST_LINE)
    .map((line) => cutLine({ ...line, identity: 0 }, line.movesUci.length));
  return {
    whole: listDistinctLines(lines),
    endingInCheck: listDistinctLines(lines.flatMap(listLinesEndingInCheck)),
  };
}

export function countHiddenMoves(line: PlayedLine): number {
  return (line.identity % MOST_HIDDEN_MOVES) + 1;
}

export function playHiddenMoves(line: PlayedLine, endPly: number): HiddenMoves {
  const firstPlyIndex = endPly - countHiddenMoves(line);
  const start = line.movesUci.slice(0, firstPlyIndex).reduce(applyReplayMove, START_POSITION);
  const fenBefore = formatReplayFen(start);
  const game = new Chess(fenBefore);
  const movesUci = line.movesUci.slice(firstPlyIndex, endPly);
  const movesSan = movesUci
    .map((uci) =>
      game.move({ from: uciFromSquare(uci), to: uciToSquare(uci), promotion: uciPromotion(uci) }),
    )
    .map(({ san }) => removeCheckSigns(san));
  return {
    fenBefore,
    game,
    movesUci,
    text: formatLocalizedMoves(movesSan, firstPlyIndex),
    seed: String(line.identity),
  };
}
