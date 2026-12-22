import { describe, expect, it } from 'vitest';
import { RESOURCES, TERRAINS } from './board.types';
import {
  expandCounts,
  listIslandCoordinates,
  MAP_RECIPES,
  MAP_SIZES,
  selectMapSize,
} from './map-recipe.core';
import { NUMBER_TOKENS } from './number-token-deal.core';

function countByRow(size: 'base' | 'large'): number[] {
  const rows = new Map<number, number>();
  for (const coordinate of listIslandCoordinates(MAP_RECIPES[size].outline)) {
    rows.set(coordinate.row, (rows.get(coordinate.row) ?? 0) + 1);
  }
  return [...rows.values()];
}

// @FollowsBlueprint test-pure-unit
describe('selectMapSize', () => {
  it('keeps two to four seats on the base map', () => {
    expect(selectMapSize(2)).toBe('base');
    expect(selectMapSize(3)).toBe('base');
    expect(selectMapSize(4)).toBe('base');
  });

  it('moves five and six seats to the large map', () => {
    expect(selectMapSize(5)).toBe('large');
    expect(selectMapSize(6)).toBe('large');
  });
});

describe('listIslandCoordinates', () => {
  it('draws the base island as rows of three, four, five, four and three tiles', () => {
    expect(countByRow('base')).toStrictEqual([3, 4, 5, 4, 3]);
    const island = listIslandCoordinates(MAP_RECIPES.base.outline);
    expect(island.slice(0, 3)).toStrictEqual([
      { column: 0, row: -2 },
      { column: 1, row: -2 },
      { column: 2, row: -2 },
    ]);
    expect(island.slice(-3)).toStrictEqual([
      { column: -2, row: 2 },
      { column: -1, row: 2 },
      { column: 0, row: 2 },
    ]);
  });

  it('draws the large island as rows of three up to six and back to three', () => {
    expect(countByRow('large')).toStrictEqual([3, 4, 5, 6, 5, 4, 3]);
    const island = listIslandCoordinates(MAP_RECIPES.large.outline);
    expect(island[0]).toStrictEqual({ column: 0, row: -3 });
    expect(island.at(-1)).toStrictEqual({ column: -1, row: 3 });
  });
});

describe('expandCounts', () => {
  it('repeats each key by its count, in the order of the keys', () => {
    expect(expandCounts({ ore: 1, wood: 2 }, RESOURCES)).toStrictEqual(['wood', 'wood', 'ore']);
  });

  it('skips a key the counts leave out', () => {
    expect(expandCounts({}, RESOURCES)).toStrictEqual([]);
  });
});

describe('MAP_RECIPES', () => {
  it('fills every tile of each island with exactly one terrain', () => {
    for (const size of MAP_SIZES) {
      const recipe = MAP_RECIPES[size];
      expect(expandCounts(recipe.terrains, TERRAINS)).toHaveLength(
        listIslandCoordinates(recipe.outline).length,
      );
    }
  });

  it('gives a number token to every producing tile and none to a desert', () => {
    for (const size of MAP_SIZES) {
      const recipe = MAP_RECIPES[size];
      const terrains = expandCounts(recipe.terrains, TERRAINS);
      const outerTerrains = expandCounts(recipe.outerIslands.terrains, TERRAINS);
      expect(expandCounts(recipe.numberTokens, NUMBER_TOKENS)).toHaveLength(
        terrains.filter((terrain) => terrain !== 'desert').length,
      );
      expect(expandCounts(recipe.outerIslands.numberTokens, NUMBER_TOKENS)).toHaveLength(
        outerTerrains.length,
      );
    }
  });

  it('opens nine ports on the base map and eleven on the large one, a 2:1 for each resource', () => {
    expect(MAP_RECIPES.base.portTrades).toHaveLength(9);
    expect(MAP_RECIPES.large.portTrades).toHaveLength(11);
    for (const size of MAP_SIZES) {
      const resources = MAP_RECIPES[size].portTrades.flatMap((trade) =>
        trade.kind === 'resource' ? [trade.resource] : [],
      );
      expect(new Set(resources)).toStrictEqual(new Set(RESOURCES));
    }
  });
});
