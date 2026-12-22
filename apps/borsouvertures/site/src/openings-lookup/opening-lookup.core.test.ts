import { describe, expect, it } from 'vitest';
import {
  buildOpeningIndex,
  findOpeningOfMoves,
  findOpeningOfPositionKey,
} from './opening-lookup.core';
import { buildLine, buildOpening, readShippedOpenings } from './openings.test-utils';

function buildSmallIndex() {
  return buildOpeningIndex([
    buildOpening('Italian Game', [
      ['Italian Game: Giuoco Piano', 'e4 e5 Nf3 Nc6 Bc4 Bc5'],
      ['Italian Game', 'e4 e5 Nf3 Nc6 Bc4'],
    ]),
    buildOpening("Queen's Gambit", [["Queen's Gambit", 'd4 d5 c4']]),
  ]);
}

function listMoves(moves: string): string[] {
  return buildLine(['game', moves]).movesUci;
}

describe('findOpeningOfMoves', () => {
  it('returns the deepest named position of a game', () => {
    expect(
      findOpeningOfMoves(listMoves('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6'), buildSmallIndex()),
    ).toEqual({
      openingId: 'italian-game',
      openingName: 'Italian Game',
      lineName: 'Italian Game: Giuoco Piano',
      ply: 6,
    });
  });

  it('keeps the last name when the next move leaves the book', () => {
    expect(findOpeningOfMoves(listMoves('e4 e5 Nf3 Nc6 Bc4 h6'), buildSmallIndex())).toEqual({
      openingId: 'italian-game',
      openingName: 'Italian Game',
      lineName: 'Italian Game',
      ply: 5,
    });
  });

  it('recognises an opening reached in another order', () => {
    expect(findOpeningOfMoves(listMoves('c4 d5 d4 e6'), buildSmallIndex())).toEqual({
      openingId: "queen's-gambit",
      openingName: "Queen's Gambit",
      lineName: "Queen's Gambit",
      ply: 3,
    });
  });

  it('stops looking after the depth of the longest line', () => {
    expect(findOpeningOfMoves(listMoves('Nf3 Nc6 Ng1 Nb8 d4 d5 c4'), buildSmallIndex())).toBeNull();
  });

  it('finds nothing in a game outside the book, and in a game with no move', () => {
    expect(findOpeningOfMoves(listMoves('a4 a5'), buildSmallIndex())).toBeNull();
    expect(findOpeningOfMoves([], buildSmallIndex())).toBeNull();
  });
});

describe('findOpeningOfPositionKey', () => {
  it('finds the opening of a position', () => {
    expect(
      findOpeningOfPositionKey(
        'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq -',
        buildSmallIndex(),
      ),
    ).toEqual({
      openingId: "queen's-gambit",
      openingName: "Queen's Gambit",
      lineName: "Queen's Gambit",
    });
  });

  it('finds nothing for a position no line ends on', () => {
    expect(
      findOpeningOfPositionKey(
        'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq -',
        buildSmallIndex(),
      ),
    ).toBeNull();
  });
});

describe('buildOpeningIndex', () => {
  const KEY = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -';

  it('keeps the longest name of a position two lines name', () => {
    const short = buildOpening('Short', [['Short', 'e4']]);
    const exact = buildOpening('Short', [['Short: Exact Variation', 'e4']]);
    expect(findOpeningOfPositionKey(KEY, buildOpeningIndex([short, exact]))?.lineName).toBe(
      'Short: Exact Variation',
    );
    expect(findOpeningOfPositionKey(KEY, buildOpeningIndex([exact, short]))?.lineName).toBe(
      'Short: Exact Variation',
    );
  });

  it('keeps the first of two names as long as each other', () => {
    const first = buildOpening('Alpha', [['Alpha', 'e4']]);
    const second = buildOpening('Gamma', [['Gamma', 'e4']]);
    expect(findOpeningOfPositionKey(KEY, buildOpeningIndex([first, second]))?.lineName).toBe(
      'Alpha',
    );
  });

  it('names every position of the shipped book', () => {
    const index = buildOpeningIndex(readShippedOpenings());
    expect(index.openingByPositionKey.size).toBe(2313);
    expect(index.deepestPly).toBe(36);
    expect(findOpeningOfMoves(listMoves('e4 e5'), index)).toBeNull();
    expect(findOpeningOfMoves(listMoves('e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5'), index)?.lineName).toBe(
      'Italian Game: Two Knights Defense, Knight Attack',
    );
  });
});
