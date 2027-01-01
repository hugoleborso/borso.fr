import type { PositionKey } from '@domain/position-key.core';
import type { BuiltDeck } from '@/decks/deck.utils';
import {
  applyReplayMove,
  formatReplayKey,
  START_POSITION,
} from '@/openings-lookup/position-replay.core';
import { listReplayedLines, type ReplayedPly } from '@/openings-lookup/replayed-lines.core';
import type { NamedOpening } from '@/openings/types';
import type { Side } from '@/state/persistedState.utils';
import { selectSideOfPly } from './move-replay.core';

export const BOOK_MOVES_SHOWN = 3;

export interface BookMove {
  uci: string;
  lineCount: number;
  deckSides: readonly Side[];
}

export type GameBook = ReadonlyMap<PositionKey, readonly BookMove[]>;

export type BookLeaver = 'reader' | 'opponent' | 'book-end';

export interface BookExit {
  ply: number;
  by: BookLeaver;
  moves: string[];
}

function countMove(
  moves: readonly BookMove[],
  uci: string,
  deckSides: readonly Side[],
): BookMove[] {
  const known = moves.find((move) => move.uci === uci);
  const counted = {
    uci,
    lineCount: (known?.lineCount ?? 0) + 1,
    deckSides: [...(known?.deckSides ?? []), ...deckSides],
  };
  return [...moves.filter((move) => move !== known), counted];
}

function addLines(
  book: GameBook,
  openings: readonly NamedOpening[],
  deckSides: readonly Side[],
): GameBook {
  const extended = new Map(book);
  const listMoves = (positionKey: PositionKey) => extended.get(positionKey) ?? [];
  for (const { lastPly } of listReplayedLines(openings)) {
    extended.set(lastPly.positionKey, listMoves(lastPly.positionKey));
    let ply: ReplayedPly = lastPly;
    while (ply.previous !== null) {
      const { positionKey } = ply.previous;
      extended.set(positionKey, countMove(listMoves(positionKey), String(ply.moveUci), deckSides));
      ply = ply.previous;
    }
  }
  return extended;
}

// @FollowsBlueprint core-projection
export function buildGameBook(openings: readonly NamedOpening[]): GameBook {
  return addLines(new Map(), openings, []);
}

export function addDecksToBook(book: GameBook, decks: readonly BuiltDeck[]): GameBook {
  return decks.reduce(
    (extended, { id, nameKey, side, lines }) =>
      addLines(extended, [{ id, name: nameKey, variations: [{ lines }] }], [side]),
    book,
  );
}

function decideLeaver(ply: number, readerSide: Side, moves: readonly BookMove[]): BookLeaver {
  if (moves.length === 0) return 'book-end';
  return selectSideOfPly(ply) === readerSide ? 'reader' : 'opponent';
}

function listMovesToShow(moves: readonly BookMove[], readerSide: Side): string[] {
  const isInHisDeck = (move: BookMove) => move.deckSides.includes(readerSide);
  return [...moves]
    .sort(
      (left, right) =>
        Number(isInHisDeck(right)) - Number(isInHisDeck(left)) || right.lineCount - left.lineCount,
    )
    .slice(0, BOOK_MOVES_SHOWN)
    .map(({ uci }) => uci);
}

export function findBookExit(
  movesUci: readonly string[],
  readerSide: Side,
  book: GameBook,
): BookExit | null {
  let position = START_POSITION;
  let bookMoves = book.get(formatReplayKey(position));
  if (bookMoves === undefined) return null;
  for (const [ply, uci] of movesUci.entries()) {
    position = applyReplayMove(position, uci);
    const nextMoves = book.get(formatReplayKey(position));
    if (nextMoves === undefined) {
      return {
        ply,
        by: decideLeaver(ply, readerSide, bookMoves),
        moves: listMovesToShow(bookMoves, readerSide),
      };
    }
    bookMoves = nextMoves;
  }
  return null;
}

export function countBookPlies(movesUci: readonly string[], book: GameBook): number {
  let position = START_POSITION;
  const firstOut = movesUci.findIndex((uci) => {
    position = applyReplayMove(position, uci);
    return !book.has(formatReplayKey(position));
  });
  return firstOut === -1 ? movesUci.length : firstOut;
}
