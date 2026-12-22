import { describe, expect, it } from 'vitest';
import {
  findReflexPosition,
  formatReflexPosition,
  isWorthCounting,
  parseReflexPosition,
  type ReflexPosition,
} from './reflex-position.core';

function buildPosition(checks: number, captures: number, danger: number): ReflexPosition {
  return {
    puzzleId: 'abcde',
    checksSan: Array.from({ length: checks }, () => 'Qh5+'),
    capturesSan: Array.from({ length: captures }, () => 'Bxe5'),
    squaresInDanger: Array.from({ length: danger }, () => 'd4'),
  };
}

// @FollowsBlueprint test-pure-unit
describe('findReflexPosition', () => {
  it('lists the checks, the captures and the pieces in danger after the opponent move', () => {
    const position = findReflexPosition(
      'scholr',
      'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
      'g8f6',
    );
    expect(position).toEqual({
      puzzleId: 'scholr',
      checksSan: ['Bxf7+', 'Qxe5+', 'Qxf7#'],
      capturesSan: ['Bxf7+', 'Qxe5+', 'Qxf7#', 'Qxh7'],
      squaresInDanger: ['e4', 'h5'],
    });
  });

  it('counts a pawn taken in passing as a capture', () => {
    const position = findReflexPosition('passer', '4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1', 'd7d5');
    expect(position).toEqual({
      puzzleId: 'passer',
      checksSan: [],
      capturesSan: ['exd6'],
      squaresInDanger: [],
    });
  });

  it('leaves a defended piece alone unless a cheaper piece attacks it', () => {
    const defendedKnight = findReflexPosition(
      'knight',
      '3rk3/8/8/8/3N4/4P3/8/4K3 b - - 0 1',
      'e8f8',
    );
    expect(defendedKnight?.squaresInDanger).toEqual([]);
    const defendedKnightAttackedByAPawn = findReflexPosition(
      'pawned',
      '4k3/8/4p3/8/3N4/4P3/8/4K3 b - - 0 1',
      'e6e5',
    );
    expect(defendedKnightAttackedByAPawn?.squaresInDanger).toEqual(['d4']);
  });

  it('leaves a defended piece alone when a piece of the same value attacks it', () => {
    const position = findReflexPosition('equals', '4k3/8/8/8/3N4/2b1P3/8/5K2 b - - 0 1', 'e8f8');
    expect(position?.squaresInDanger).toEqual([]);
  });

  it('ignores an attacker that may not leave its king', () => {
    const pinnedKnight = findReflexPosition(
      'pinnd2',
      '4k3/8/4n3/8/3P4/8/4R3/6K1 b - - 0 1',
      'e8d8',
    );
    expect(pinnedKnight?.squaresInDanger).toEqual(['d4']);
    const stillPinned = findReflexPosition(
      'pinnd3',
      '4k3/7p/4n3/8/3P4/8/4R3/6K1 b - - 0 1',
      'h7h6',
    );
    expect(stillPinned?.squaresInDanger).toEqual([]);
  });

  it('refuses a position where the reader is in check', () => {
    expect(findReflexPosition('checks', '3rk3/8/8/8/8/8/8/4K3 b - - 0 1', 'd8d1')).toBeNull();
  });

  it('refuses a position where the reader can promote', () => {
    expect(findReflexPosition('queens', '4k3/P7/8/8/8/8/8/4K3 b - - 0 1', 'e8e7')).toBeNull();
  });

  it('plays the piece the opponent promotes to', () => {
    const position = findReflexPosition('promos', '8/8/8/8/8/2k5/p7/5K2 b - - 0 1', 'a2a1n');
    expect(position?.capturesSan).toEqual([]);
    expect(findReflexPosition('promos', '8/8/8/8/8/2k5/p7/5K2 b - - 0 1', 'a2a1q')).toBeNull();
  });
});

describe('isWorthCounting', () => {
  it.each([
    [buildPosition(6, 6, 6), true],
    [buildPosition(2, 1, 0), true],
    [buildPosition(0, 1, 2), true],
    [buildPosition(7, 1, 1), false],
    [buildPosition(1, 7, 1), false],
    [buildPosition(1, 1, 7), false],
    [buildPosition(1, 1, 1), false],
    [buildPosition(0, 3, 0), false],
    [buildPosition(0, 0, 0), false],
  ])('decides on case %#', (position, isWorth) => {
    expect(isWorthCounting(position)).toBe(isWorth);
  });
});

describe('formatReflexPosition and parseReflexPosition', () => {
  const position: ReflexPosition = {
    puzzleId: 'pPWaQ',
    checksSan: ['Ne7+', 'Qh5+'],
    capturesSan: [],
    squaresInDanger: ['b2'],
  };

  it('writes the position as one line, and reads it back', () => {
    expect(formatReflexPosition(position)).toBe('pPWaQ,Ne7+ Qh5+,,b2');
    expect(parseReflexPosition('pPWaQ,Ne7+ Qh5+,,b2')).toEqual(position);
  });
});
