import { describe, expect, it } from 'vitest';
import type { HexCoordinate, Tile } from './board.types';
import { buildBoardGraph } from './board-graph.core';
import { keyOfCoordinate, listRingAround } from './hex-grid.core';
import { listIslandCoordinates, MAP_RECIPES } from './map-recipe.core';
import { listCoastSides, placePorts } from './port-placement.core';

const CENTRE = { column: 0, row: 0 };

function buildIslandTiles(island: readonly HexCoordinate[]): Tile[] {
  return [...island, ...listRingAround(island)].map((coordinate, id) => ({
    id,
    coordinate,
    face:
      id < island.length
        ? { kind: 'revealed', terrain: 'wool', numberToken: 4 }
        : { kind: 'revealed', terrain: 'sea', numberToken: null },
  }));
}

// @FollowsBlueprint test-pure-unit
describe('listCoastSides', () => {
  it('walks round a lone tile clockwise, starting from its north-west side', () => {
    expect(listCoastSides([CENTRE]).map((side) => side.sea)).toStrictEqual([
      { column: 0, row: -1 },
      { column: 1, row: -1 },
      { column: 1, row: 0 },
      { column: 0, row: 1 },
      { column: -1, row: 1 },
      { column: -1, row: 0 },
    ]);
  });

  it('lists the thirty sides of the base island, each from a land tile to the sea', () => {
    const island = listIslandCoordinates(MAP_RECIPES.base.outline);
    const inside = new Set(island.map(keyOfCoordinate));
    const coast = listCoastSides(island);
    expect(coast).toHaveLength(30);
    for (const side of coast) {
      expect(inside.has(keyOfCoordinate(side.land))).toBe(true);
      expect(inside.has(keyOfCoordinate(side.sea))).toBe(false);
    }
  });
});

describe('placePorts', () => {
  it('spreads the ports evenly round the coast, each on a sea tile serving the two ends of its side', () => {
    const tiles = buildIslandTiles([CENTRE]);
    const graph = buildBoardGraph(tiles, new Set([0]));
    const tileIdByKey = new Map(tiles.map((tile) => [keyOfCoordinate(tile.coordinate), tile.id]));
    const ports = placePorts(
      [CENTRE],
      [{ kind: 'generic' }, { kind: 'resource', resource: 'ore' }, { kind: 'generic' }],
      graph,
      tileIdByKey,
    );
    expect(ports).toStrictEqual([
      { tile: 1, vertices: [4, 5], trade: { kind: 'generic' } },
      { tile: 4, vertices: [0, 1], trade: { kind: 'resource', resource: 'ore' } },
      { tile: 5, vertices: [2, 3], trade: { kind: 'generic' } },
    ]);
  });
});
