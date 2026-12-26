import type { CardId } from '@domain/review-event.core';
import { findDeck } from '@/decks/card.core';
import type { BuiltDeck, BuiltDeckLine } from '@/decks/deck.utils';
import { buildMoveCardFinder, type LineMove, listLineMoves } from '@/decks/line-moves.core';
import { findDeckLine } from '@/decks/line-stepper.utils';
import { isSameLine, type LineProgress, type LineRef } from './line-progress.core';

export interface PreparedLine {
  deck: BuiltDeck;
  line: BuiltDeckLine;
  moves: LineMove[];
  isLearned: boolean;
}

// @FollowsBlueprint core-projection
export function prepareLines(
  decks: readonly BuiltDeck[],
  refs: readonly LineRef[],
  progress: readonly LineProgress[],
): PreparedLine[] {
  const findMoveCard = buildMoveCardFinder(decks);
  const prepared: PreparedLine[] = [];
  for (const ref of refs) {
    const deck = findDeck(decks, ref.deckId);
    if (deck === null) continue;
    const line = findDeckLine(deck.lines, ref.lineName);
    if (line === null) continue;
    prepared.push({
      deck,
      line,
      moves: listLineMoves(deck, line, findMoveCard),
      isLearned: progress.some((known) => known.isLearned && isSameLine(known, ref)),
    });
  }
  return prepared;
}

export function buildPreparedLineRef({ deck, line }: PreparedLine): LineRef {
  return { deckId: deck.id, lineName: line.name };
}

export function listPreparedCardIds(lines: readonly PreparedLine[]): CardId[] {
  return lines
    .flatMap((line) => line.moves)
    .map((move) => move.cardId)
    .filter((cardId) => cardId !== null);
}
