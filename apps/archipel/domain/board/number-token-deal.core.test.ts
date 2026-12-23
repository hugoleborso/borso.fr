import { mulberry32 } from '@borso/shared/random/seeded-generator';
import { describe, expect, it } from 'vitest';
import type { HexCoordinate, NumberToken } from './board.types';
import { areNeighbours, keyOfCoordinate } from './hex-grid.core';
import {
  dealNumberTokens,
  isRedNumberToken,
  NUMBER_TOKENS,
  pickTilesApart,
} from './number-token-deal.core';

const FIRST = { column: 0, row: 0 };
const SECOND = { column: 1, row: 0 };
const THIRD = { column: 2, row: 0 };
const FOURTH = { column: 3, row: 0 };
const FIFTH = { column: 4, row: 0 };
const ROW_OF_THREE = [FIRST, SECOND, THIRD];

// @FollowsBlueprint test-pure-unit
describe('isRedNumberToken', () => {
  it('marks only the 6 and the 8, the totals rolled most often', () => {
    expect(NUMBER_TOKENS.filter(isRedNumberToken)).toStrictEqual([6, 8]);
  });
});

describe('pickTilesApart', () => {
  it('picks no tile when none is asked', () => {
    expect(pickTilesApart(ROW_OF_THREE, 0)).toStrictEqual([]);
  });

  it('skips a tile beside one already picked', () => {
    expect(pickTilesApart(ROW_OF_THREE, 2)).toStrictEqual([FIRST, THIRD]);
  });

  it('backs out of a first pick that leaves too little room', () => {
    expect(pickTilesApart([SECOND, FIRST, THIRD, FOURTH, FIFTH], 3)).toStrictEqual([
      FIRST,
      THIRD,
      FIFTH,
    ]);
  });

  it('refuses when the tiles cannot stand apart', () => {
    expect(() => pickTilesApart(ROW_OF_THREE, 3)).toThrow('No 3 tiles among 3 stand apart');
  });
});

describe('dealNumberTokens', () => {
  it('puts the red tokens on tiles apart first, then the others in order', () => {
    const dealt = dealNumberTokens([FIRST, SECOND, THIRD, FOURTH], [2, 8, 3, 6], () => 0);
    expect([...dealt.entries()]).toStrictEqual([
      ['0,0', 8],
      ['2,0', 6],
      ['1,0', 2],
      ['3,0', 3],
    ]);
  });

  it('deals every token once and never sets two red tokens side by side', () => {
    const tiles: HexCoordinate[] = [];
    for (let row = 0; row < 4; row++)
      for (let column = 0; column < 4; column++) tiles.push({ column, row });
    const tokens: NumberToken[] = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 11, 12];
    const dealt = dealNumberTokens(tiles, tokens, mulberry32(7));
    expect([...dealt.values()].toSorted((left, right) => left - right)).toStrictEqual(tokens);
    const redTiles = tiles.filter((tile) =>
      isRedNumberToken(dealt.get(keyOfCoordinate(tile)) ?? 2),
    );
    expect(redTiles).toHaveLength(4);
    for (const tile of redTiles) {
      expect(redTiles.some((other) => areNeighbours(tile, other))).toBe(false);
    }
  });
});
