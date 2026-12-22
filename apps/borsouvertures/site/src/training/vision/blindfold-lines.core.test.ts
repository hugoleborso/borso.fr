import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { buildLine, buildOpening } from '@/openings-lookup/openings.test-utils';
import { hashText } from '@/training/openings/seeded-order.utils';
import {
  buildBlindfoldLines,
  countHiddenMoves,
  playHiddenMoves,
  removeCheckSigns,
} from './blindfold-lines.core';

const LONG_LINE = 'd4 Nf6 c4 e6 Nc3 Bb4 Bd2 Bxc3 Bxc3 Bb4';
const QUEEN_CHECKS = 'e4 e5 Qh5 g6 Qxe5+ Qe7 Qxh8 Qxe4+';

function listMoves(lines: readonly { movesSan: readonly string[] }[]): string[] {
  return lines.map(({ movesSan }) => movesSan.join(' ')).toSorted();
}

describe('removeCheckSigns', () => {
  it('removes the signs of a check and of a mate', () => {
    expect(['Qh5+', 'Qf7#', 'O-O'].map(removeCheckSigns)).toEqual(['Qh5', 'Qf7', 'O-O']);
  });
});

describe('buildBlindfoldLines', () => {
  it('keeps the lines of six moves or more, each under the hash of its moves', () => {
    const { whole, endingInCheck } = buildBlindfoldLines([
      buildOpening('Alpha', [
        ['Alpha', 'e4 e5 Nf3 Nc6 Bb5'],
        ['Alpha', 'e4 e5 Nf3 Nc6 Bb5 a6'],
      ]),
    ]);
    const { movesSan, movesUci } = buildLine(['Alpha', 'e4 e5 Nf3 Nc6 Bb5 a6']);
    expect(whole).toEqual([{ movesSan, movesUci, identity: hashText(movesUci.join(' ')) }]);
    expect(endingInCheck).toEqual([]);
  });

  it('cuts a line after each check from the fifth move on, and keeps each start once', () => {
    const { whole, endingInCheck } = buildBlindfoldLines([
      buildOpening('Alpha', [
        ['Alpha', QUEEN_CHECKS],
        ['Alpha', `${QUEEN_CHECKS} Ne2`],
        ['Alpha', 'e4 d5 Bb5+ c6 Bd3 Nf6'],
      ]),
    ]);
    expect(listMoves(whole)).toEqual(
      [QUEEN_CHECKS, `${QUEEN_CHECKS} Ne2`, 'e4 d5 Bb5+ c6 Bd3 Nf6'].toSorted(),
    );
    expect(listMoves(endingInCheck)).toEqual(['e4 e5 Qh5 g6 Qxe5+', QUEEN_CHECKS]);
    const identities = whole.map(({ identity }) => identity);
    expect(identities).toEqual(identities.toSorted((left, right) => left - right));
  });
});

describe('countHiddenMoves', () => {
  it.each([
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 1],
  ])('hides from one to three moves, identity %i gives %i', (identity, count) => {
    expect(countHiddenMoves({ movesSan: [], movesUci: [], identity })).toBe(count);
  });
});

describe('playHiddenMoves', () => {
  it('starts before the hidden moves and plays them', () => {
    const line = { ...buildLine(['Alpha', QUEEN_CHECKS]), identity: 5 };
    const hidden = playHiddenMoves(line, 8);
    const before = new Chess();
    for (const san of QUEEN_CHECKS.split(' ').slice(0, 5)) before.move(san);
    expect(hidden.fenBefore).toBe(before.fen());
    for (const san of ['Qe7', 'Qxh8', 'Qxe4+']) before.move(san);
    expect(hidden.game.fen()).toBe(before.fen());
    expect({
      moves: hidden.moves.map(({ lan }) => lan),
      values: hidden.values,
      seed: hidden.seed,
    }).toEqual({
      moves: ['d8e7', 'e5h8', 'e7e4'],
      values: { movesEnglish: '3... Qe7 4. Qxh8 Qxe4', movesFrench: '3... De7 4. Dxh8 Dxe4' },
      seed: '5',
    });
  });

  it('can stop before the end of the line', () => {
    const line = {
      ...buildLine(['Alpha', LONG_LINE.split(' ').slice(0, 9).join(' ')]),
      identity: 3,
    };
    expect(playHiddenMoves(line, 8).moves.map(({ san }) => san)).toEqual(['Bxc3']);
  });

  it('promotes a hidden pawn', () => {
    const line = {
      ...buildLine(['Alpha', 'a4 b5 axb5 a6 bxa6 Bb7 axb7 h6 bxa8=Q']),
      identity: 0,
    };
    expect(playHiddenMoves(line, 9).game.get('a8')).toEqual({ type: 'q', color: 'w' });
  });
});
