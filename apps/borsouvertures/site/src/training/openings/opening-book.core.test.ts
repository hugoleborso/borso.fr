import { describe, expect, it } from 'vitest';
import { buildOpening } from '@/openings-lookup/openings.test-utils';
import { listBookLines } from './opening-book.core';

function listFacts() {
  return listBookLines([
    buildOpening("Queen's Gambit", [
      ["Queen's Gambit", 'd4 d5 c4'],
      ["Queen's Gambit", 'd4 d5 c4 h6'],
    ]),
    buildOpening('English Opening', [
      ['English Opening', 'c4'],
      ['English Opening: Anglo-Dutch, Hickmann, Sub', 'c4 d5 d4 a6'],
    ]),
  ]).map(({ line, lineCount, trueNames, parentNames, isShortestOfName }) => ({
    moves: line.movesSan.join(' '),
    lineCount,
    trueNames: trueNames.toSorted(),
    parentNames,
    isShortestOfName,
  }));
}

describe('listBookLines', () => {
  it('counts the lines that go through each one, and names all it passes in any order', () => {
    expect(listFacts()).toEqual([
      {
        moves: 'c4',
        lineCount: 2,
        trueNames: ['English Opening'],
        parentNames: [],
        isShortestOfName: true,
      },
      {
        moves: 'c4 d5 d4 a6',
        lineCount: 1,
        trueNames: [
          'English Opening',
          'English Opening: Anglo-Dutch, Hickmann, Sub',
          "Queen's Gambit",
        ],
        parentNames: [
          'English Opening',
          'English Opening: Anglo-Dutch',
          'English Opening: Anglo-Dutch, Hickmann',
        ],
        isShortestOfName: true,
      },
      {
        moves: 'd4 d5 c4',
        lineCount: 2,
        trueNames: ["Queen's Gambit"],
        parentNames: [],
        isShortestOfName: true,
      },
      {
        moves: 'd4 d5 c4 h6',
        lineCount: 1,
        trueNames: ["Queen's Gambit", "Queen's Gambit"],
        parentNames: [],
        isShortestOfName: false,
      },
    ]);
  });

  it('names a position after every line that ends on it', () => {
    const lines = listBookLines([
      buildOpening('Reti', [
        ['Reti', 'Nf3 d5 c4'],
        ['Reti: Reversed', 'c4 d5 Nf3'],
      ]),
    ]);
    expect(lines.map(({ trueNames }) => trueNames)).toEqual([
      ['Reti: Reversed', 'Reti'],
      ['Reti: Reversed', 'Reti'],
    ]);
  });

  it('gives the shortest line its name whichever comes first', () => {
    const lines = listBookLines([
      buildOpening('Caro-Kann Defense', [
        ['Caro-Kann Defense', 'c4 c6 e4'],
        ['Caro-Kann Defense', 'e4 c6'],
        ['Caro-Kann Defense', 'h4 c6'],
      ]),
    ]);
    expect(lines.map(({ isShortestOfName }) => isShortestOfName)).toEqual([false, true, false]);
  });
});
