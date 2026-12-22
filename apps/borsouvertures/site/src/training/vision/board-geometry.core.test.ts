import { Chess, SQUARES } from 'chess.js';
import { describe, expect, it } from 'vitest';
import {
  ALL_SQUARES,
  formatSparsePlacement,
  isBishopMove,
  isDarkSquare,
  isKnightMove,
  listMirroredSquares,
  measureDistanceFromEdge,
  measureGap,
  readFileNumber,
  readRankNumber,
} from './board-geometry.core';

describe('ALL_SQUARES', () => {
  it('holds the sixty-four squares of a board once', () => {
    expect(ALL_SQUARES.toSorted()).toEqual(SQUARES.toSorted());
  });
});

describe('isDarkSquare', () => {
  it('agrees with chess.js on every square', () => {
    const game = new Chess();
    expect(SQUARES.filter((square) => isDarkSquare(square))).toEqual(
      SQUARES.filter((square) => game.squareColor(square) === 'dark'),
    );
  });
});

describe('reading a square', () => {
  it('counts files and ranks from one', () => {
    expect([readFileNumber('a8'), readRankNumber('a8')]).toEqual([1, 8]);
    expect([readFileNumber('h1'), readRankNumber('h1')]).toEqual([8, 1]);
  });

  it('measures how far apart two squares are, in either direction', () => {
    expect(measureGap('b2', 'g3')).toEqual({ files: 5, ranks: 1 });
    expect(measureGap('g3', 'b2')).toEqual({ files: 5, ranks: 1 });
  });

  it.each([
    ['a1', 0],
    ['h8', 0],
    ['a4', 3],
    ['b1', 1],
    ['d4', 6],
    ['e5', 6],
    ['g3', 3],
  ])('puts %s %i steps from the edges', (square, distance) => {
    expect(measureDistanceFromEdge(square)).toBe(distance);
  });

  it('mirrors a square across each middle line and across both', () => {
    expect(listMirroredSquares('b3')).toEqual(['g3', 'b6', 'g6']);
  });
});

describe('moves on an empty board', () => {
  it('knows a knight move', () => {
    expect(isKnightMove('b1', 'c3')).toBe(true);
    expect(isKnightMove('b1', 'd2')).toBe(true);
    expect(isKnightMove('b1', 'c2')).toBe(false);
    expect(isKnightMove('b1', 'b1')).toBe(false);
  });

  it('knows a bishop move', () => {
    expect(isBishopMove('a1', 'h8')).toBe(true);
    expect(isBishopMove('c4', 'b5')).toBe(true);
    expect(isBishopMove('a1', 'h7')).toBe(false);
    expect(isBishopMove('a1', 'a1')).toBe(false);
  });
});

describe('formatSparsePlacement', () => {
  it('writes the pieces and counts the empty squares between them', () => {
    expect(formatSparsePlacement({ e1: 'K', e8: 'k', a4: 'N', h4: 'n' })).toBe(
      '4k3/8/8/8/N6n/8/8/4K3',
    );
  });
});
