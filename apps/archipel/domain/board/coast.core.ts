import type {
  Board,
  EdgeId,
  NumberToken,
  Terrain,
  Tile,
  TileFace,
  TileId,
  VertexId,
} from './board.types';
import { requireEdge, requireTile, requireVertex } from './board-graph.core';

const TILES_AROUND_A_VERTEX = 3;
const TILES_BESIDE_AN_EDGE = 2;

export function readTerrain(face: TileFace): Terrain | null {
  return face.kind === 'hidden' ? null : face.terrain;
}

export function readNumberToken(face: TileFace): NumberToken | null {
  return face.kind === 'hidden' ? null : face.numberToken;
}

export function isLandTile(tile: Tile): boolean {
  const terrain = readTerrain(tile.face);
  return terrain !== null && terrain !== 'sea';
}

export function isSeaTile(tile: Tile): boolean {
  return readTerrain(tile.face) === 'sea';
}

function isBetweenLandAndSea(
  board: Pick<Board, 'tiles'>,
  tileIds: readonly TileId[],
  slotCount: number,
): boolean {
  const tiles = tileIds.map((tile) => requireTile(board, tile));
  return tiles.some(isLandTile) && (tiles.length < slotCount || tiles.some(isSeaTile));
}

// @FollowsBlueprint core-decision
export function isCoastalVertex(
  board: Pick<Board, 'tiles' | 'vertices'>,
  vertex: VertexId,
): boolean {
  return isBetweenLandAndSea(board, requireVertex(board, vertex).tiles, TILES_AROUND_A_VERTEX);
}

export function isCoastalEdge(board: Pick<Board, 'tiles' | 'edges'>, edge: EdgeId): boolean {
  return isBetweenLandAndSea(board, requireEdge(board, edge).tiles, TILES_BESIDE_AN_EDGE);
}
