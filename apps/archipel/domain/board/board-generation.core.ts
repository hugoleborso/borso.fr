import {
  mulberry32,
  type RandomDraw,
  seedFromText,
  shuffleWithDraw,
} from '@borso/shared/random/seeded-generator';
import type { GameSettings } from '../game-settings.types';
import {
  type Board,
  type HexCoordinate,
  type NumberToken,
  type Terrain,
  TERRAINS,
  type Tile,
  type TileFace,
} from './board.types';
import { buildBoardGraph, requireAt } from './board-graph.core';
import { isLandTile } from './coast.core';
import { compareReadingOrder, keyOfCoordinate, listRingAround } from './hex-grid.core';
import {
  expandCounts,
  listIslandCoordinates,
  MAP_RECIPES,
  type MapRecipe,
  selectMapSize,
} from './map-recipe.core';
import { dealNumberTokens, NUMBER_TOKENS } from './number-token-deal.core';
import { placePorts } from './port-placement.core';

export type BoardRequest = Pick<GameSettings, 'seatCount' | 'expansions' | 'mapLayout' | 'mapSeed'>;

export const STANDARD_MAP_SEED = 'archipel-standard-map';

const PRODUCING_TERRAINS: ReadonlySet<Terrain | null> = new Set<Terrain>([
  'wood',
  'brick',
  'wheat',
  'wool',
  'ore',
  'gold',
]);

type PlannedTerrain = Terrain | null;

interface PlannedTile {
  readonly coordinate: HexCoordinate;
  readonly terrain: PlannedTerrain;
}

function pairInOrder(
  coordinates: readonly HexCoordinate[],
  terrains: readonly PlannedTerrain[],
): PlannedTile[] {
  return coordinates.map((coordinate, index) => ({
    coordinate,
    terrain: requireAt(terrains, index),
  }));
}

function planOuterIslands(
  recipe: MapRecipe,
  ring: readonly HexCoordinate[],
  draw: RandomDraw,
): PlannedTile[] {
  const land = expandCounts(recipe.outerIslands.terrains, TERRAINS);
  const hidden = Array.from({ length: recipe.outerIslands.hiddenTiles }, () => null);
  const sea = Array.from(
    { length: ring.length - land.length - hidden.length },
    () => 'sea' as const,
  );
  return pairInOrder(
    shuffleWithDraw(ring, draw),
    shuffleWithDraw([...land, ...hidden, ...sea], draw),
  );
}

function isProducing(tile: PlannedTile): boolean {
  return PRODUCING_TERRAINS.has(tile.terrain);
}

function finishFace(terrain: PlannedTerrain, numberToken: NumberToken | undefined): TileFace {
  if (terrain === null) return { kind: 'hidden' };
  return { kind: 'revealed', terrain, numberToken: numberToken ?? null };
}

// @FollowsBlueprint core-decision
export function generateBoard(request: BoardRequest): Board {
  const draw = mulberry32(
    seedFromText(request.mapLayout === 'standard' ? STANDARD_MAP_SEED : request.mapSeed),
  );
  const recipe = MAP_RECIPES[selectMapSize(request.seatCount)];
  const withSea = request.expansions.includes('sea');
  const island = listIslandCoordinates(recipe.outline);
  const frame = listRingAround(island);
  const outerRing = withSea ? listRingAround([...island, ...frame]) : [];
  const planned: PlannedTile[] = [
    ...pairInOrder(island, shuffleWithDraw(expandCounts(recipe.terrains, TERRAINS), draw)),
    ...frame.map((coordinate) => ({ coordinate, terrain: 'sea' as const })),
    ...planOuterIslands(recipe, outerRing, draw),
  ];
  const tokens = [
    ...expandCounts(recipe.numberTokens, NUMBER_TOKENS),
    ...(withSea ? expandCounts(recipe.outerIslands.numberTokens, NUMBER_TOKENS) : []),
  ];
  const tokenByKey = dealNumberTokens(
    planned.filter(isProducing).map((tile) => tile.coordinate),
    tokens,
    draw,
  );
  const tiles = [...planned]
    .sort((left, right) => compareReadingOrder(left.coordinate, right.coordinate))
    .map((tile, id): Tile => ({
      id,
      coordinate: tile.coordinate,
      face: finishFace(tile.terrain, tokenByKey.get(keyOfCoordinate(tile.coordinate))),
    }));
  const playable = new Set(
    tiles.filter((tile) => withSea || isLandTile(tile)).map((tile) => tile.id),
  );
  const graph = buildBoardGraph(tiles, playable);
  const tileIdByKey = new Map(tiles.map((tile) => [keyOfCoordinate(tile.coordinate), tile.id]));
  return {
    tiles,
    vertices: graph.vertices,
    edges: graph.edges,
    ports: placePorts(island, shuffleWithDraw(recipe.portTrades, draw), graph, tileIdByKey),
  };
}
