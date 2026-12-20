import { describe, expect, it } from 'vitest';
import type { Board, Tile, TileFace, Vertex } from './board.types';
import {
  BEST_HARVEST_SPOT_COUNT,
  countPips,
  scoreHarvest,
  selectBestHarvestSpots,
} from './harvest-score.core';
import { NUMBER_TOKENS } from './number-token-deal.core';

function tileOf(id: number, face: TileFace): Tile {
  return { id, coordinate: { column: id, row: 0 }, face };
}

function vertexOn(id: number, tiles: readonly number[]): Vertex {
  return { id, tiles, edges: [], neighbours: [] };
}

function buildBoard(): Pick<Board, 'tiles' | 'vertices'> {
  return {
    tiles: [
      tileOf(0, { kind: 'revealed', terrain: 'wheat', numberToken: 6 }),
      tileOf(1, { kind: 'revealed', terrain: 'ore', numberToken: 11 }),
      tileOf(2, { kind: 'revealed', terrain: 'desert', numberToken: null }),
      tileOf(3, { kind: 'hidden' }),
      tileOf(4, { kind: 'revealed', terrain: 'sea', numberToken: null }),
      tileOf(5, { kind: 'revealed', terrain: 'gold', numberToken: 9 }),
    ],
    vertices: [
      vertexOn(0, [0, 1, 2]),
      vertexOn(1, [0, 3, 4]),
      vertexOn(2, [5]),
      vertexOn(3, [1]),
      vertexOn(4, [1, 4]),
    ],
  };
}

// @FollowsBlueprint test-pure-unit
describe('countPips', () => {
  it('counts the ways two dice roll each token, five for a 6 or an 8 down to one for a 2 or a 12', () => {
    expect(
      NUMBER_TOKENS.map((numberToken) =>
        countPips({ kind: 'revealed', terrain: 'wood', numberToken }),
      ),
    ).toStrictEqual([1, 2, 3, 4, 5, 5, 4, 3, 2, 1]);
  });

  it('counts nothing on a tile without a token or still hidden', () => {
    expect(countPips({ kind: 'revealed', terrain: 'desert', numberToken: null })).toBe(0);
    expect(countPips({ kind: 'hidden' })).toBe(0);
  });
});

describe('scoreHarvest', () => {
  it('adds the pips of every tile around the corner', () => {
    expect(scoreHarvest(buildBoard(), 0)).toBe(7);
  });

  it('counts a hidden tile and the sea as nothing and a gold field as its token', () => {
    expect(scoreHarvest(buildBoard(), 1)).toBe(5);
    expect(scoreHarvest(buildBoard(), 2)).toBe(4);
  });
});

describe('selectBestHarvestSpots', () => {
  it('keeps the three best scores, best first', () => {
    expect(BEST_HARVEST_SPOT_COUNT).toBe(3);
    expect(selectBestHarvestSpots(buildBoard(), [3, 2, 1, 0])).toStrictEqual([0, 1, 2]);
  });

  it('breaks a tie on the lower vertex identifier', () => {
    expect(selectBestHarvestSpots(buildBoard(), [4, 3])).toStrictEqual([3, 4]);
  });

  it('returns every candidate when fewer than three are legal', () => {
    expect(selectBestHarvestSpots(buildBoard(), [2])).toStrictEqual([2]);
  });
});
