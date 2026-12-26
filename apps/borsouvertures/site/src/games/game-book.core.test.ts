import { beforeAll, describe, expect, it } from 'vitest';
import type { BuiltDeck } from '@/decks/deck.utils';
import {
  buildLine,
  buildOpening,
  type NamedMoves,
  readEveryNamedOpening,
} from '@/openings-lookup/openings.test-utils';
import { formatReplayKey, START_POSITION } from '@/openings-lookup/position-replay.core';
import type { Side } from '@/state/persistedState.utils';
import {
  addDecksToBook,
  buildGameBook,
  countBookPlies,
  findBookExit,
  type GameBook,
} from './game-book.core';

const VIENNA = 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Qf3 Nc6';
const GRAND_PRIX = 'e4 c5 Nc3 Nc6 f4 g6 Nf3 Bg7 Bb5';
const CARO_KANN = 'e4 c6 d4 d5 e5 Bf5 Nf3 e6';
const ALBIN = 'd4 d5 c4 e5 dxe5 d4 Nf3 Nc6 a3';

function listMoves(movesText: string): string[] {
  return buildLine(['game', movesText]).movesUci;
}

function buildDeck(side: Side, ...lines: string[]): BuiltDeck {
  return {
    id: `deck-${side}`,
    nameKey: 'invented',
    side,
    lines: lines.map((movesText) => buildLine([movesText, movesText])),
    cards: [],
    ideas: [],
  };
}

function buildBook(...lines: string[]): GameBook {
  return buildGameBook([
    buildOpening(
      'Invented',
      lines.map((movesText): NamedMoves => [movesText, movesText]),
    ),
  ]);
}

// @FollowsBlueprint test-pure-unit
describe('the exit of real games from the lists the app ships', () => {
  let book: GameBook = new Map();

  beforeAll(() => {
    book = buildGameBook(readEveryNamedOpening());
  });

  it.each([
    ['Vienna', VIENNA, 'white', { ply: 9, by: 'opponent', moves: ['f7f5'] }],
    ['Vienna', VIENNA, 'black', { ply: 9, by: 'reader', moves: ['f7f5'] }],
    ['Grand Prix', GRAND_PRIX, 'white', { ply: 8, by: 'reader', moves: ['f1c4'] }],
    ['Caro-Kann', CARO_KANN, 'black', { ply: 7, by: 'book-end', moves: [] }],
  ] as const)('of the %s, %s, read by %s', (...[, movesText, side, exit]) => {
    expect(findBookExit(listMoves(movesText), side, book)).toEqual(exit);
  });

  it('counts a line of his own deck as the book', () => {
    const game = listMoves(ALBIN);
    expect(findBookExit(game, 'white', book)).toMatchObject({ ply: 8, by: 'reader' });
    const withDeck = addDecksToBook(book, [buildDeck('black', `${ALBIN} Nge7`)]);
    expect(findBookExit(game, 'white', withDeck)).toBeNull();
  });
});

describe('the book', () => {
  it('counts the lines through each move, and the sides of the decks that hold it', () => {
    const lists = buildBook('e4 e5', 'e4 c5');
    const start = formatReplayKey(START_POSITION);
    expect(lists.get(start)).toEqual([{ uci: 'e2e4', lineCount: 2, deckSides: [] }]);
    expect(addDecksToBook(lists, [buildDeck('white', 'e4 e6')]).get(start)).toEqual([
      { uci: 'e2e4', lineCount: 3, deckSides: ['white'] },
    ]);
  });
});

describe('findBookExit', () => {
  it('knows a position reached in another order of moves', () => {
    const book = buildBook('d4 Nf6 c4 e6 Nc3', 'c4 Nf6 d4');
    expect(findBookExit(listMoves('c4 Nf6 d4 e6 Nc3 a6'), 'white', book)).toEqual({
      ply: 5,
      by: 'book-end',
      moves: [],
    });
  });

  it('names the move of a deck of his side first, then the ones most lines hold', () => {
    const lists = buildBook('e4 c5', 'e4 e5', 'e4 e5 Nf3', 'e4 e5 Nc3', 'e4 e6', 'e4 e6 d4');
    const decks = [buildDeck('black', 'e4 c6'), buildDeck('white', 'e4 d6', 'e4 d6 d4')];
    const book = addDecksToBook(lists, decks);
    const game = listMoves('e4 a6');
    expect(findBookExit(game, 'black', book)?.moves).toEqual(['c7c6', 'e7e5', 'e7e6']);
    expect(findBookExit(game, 'white', book)?.moves).toEqual(['d7d6', 'e7e5', 'e7e6']);
  });

  it('leaves the book of the lists as it was when decks are added', () => {
    const lists = buildBook('e4 e5');
    addDecksToBook(lists, [buildDeck('white', 'd4 d5')]);
    expect(findBookExit(listMoves('d4'), 'white', lists)).toEqual({
      ply: 0,
      by: 'reader',
      moves: ['e2e4'],
    });
  });

  it('says nothing of a game that stays in the book, or when there is no book', () => {
    expect(findBookExit(listMoves('e4 e5'), 'white', buildBook('e4 e5 Nf3'))).toBeNull();
    expect(findBookExit(listMoves('e4 e5'), 'white', buildBook('e4 e5'))).toBeNull();
    expect(findBookExit(listMoves('e4 e5'), 'white', new Map())).toBeNull();
  });
});

describe('countBookPlies', () => {
  it('counts the moves played before the game leaves the book', () => {
    const book = buildBook('e4 e5 Nf3', 'e4 c5');
    expect(countBookPlies(listMoves('e4 e5 Nc3 Nc6'), book)).toBe(2);
    expect(countBookPlies(listMoves('e4 e5 Nf3 Nc6'), book)).toBe(3);
    expect(countBookPlies(listMoves('e4 e5'), book)).toBe(2);
    expect(countBookPlies(listMoves('d4 d5'), book)).toBe(0);
  });

  it('counts none without a book', () => {
    expect(countBookPlies(listMoves('e4 e5'), new Map())).toBe(0);
  });
});
