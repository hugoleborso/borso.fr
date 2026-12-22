import type {
  Board,
  Edge,
  EdgeId,
  HexCoordinate,
  Tile,
  TileId,
  Vertex,
  VertexId,
} from './board.types';
import { HEX_SIDES, keyOfCoordinate, keyOfCoordinates, stepFrom } from './hex-grid.core';

export interface BoardGraph {
  readonly vertices: readonly Vertex[];
  readonly edges: readonly Edge[];
  readonly edgeIdBySide: ReadonlyMap<string, EdgeId>;
}

interface Corner {
  readonly id: VertexId;
  readonly coordinates: readonly HexCoordinate[];
}

export function requireAt<TItem>(items: readonly TItem[], index: number): TItem {
  const entry = items[index];
  if (entry === undefined) throw new RangeError(`No board entry at index ${index}`);
  return entry;
}

export function requireEntry<TValue>(entries: ReadonlyMap<string, TValue>, key: string): TValue {
  const value = entries.get(key);
  if (value === undefined) throw new RangeError(`No board entry for key ${key}`);
  return value;
}

export function requireTile(board: Pick<Board, 'tiles'>, tile: TileId): Tile {
  return requireAt(board.tiles, tile);
}

export function requireVertex(board: Pick<Board, 'vertices'>, vertex: VertexId): Vertex {
  return requireAt(board.vertices, vertex);
}

export function requireEdge(board: Pick<Board, 'edges'>, edge: EdgeId): Edge {
  return requireAt(board.edges, edge);
}

function claimCorner(
  corners: Map<string, Corner>,
  coordinates: readonly HexCoordinate[],
): VertexId {
  const key = keyOfCoordinates(coordinates);
  const known = corners.get(key);
  if (known !== undefined) return known.id;
  corners.set(key, { id: corners.size, coordinates });
  return corners.size - 1;
}

function listTileIds(
  tileIdByKey: ReadonlyMap<string, TileId>,
  coordinates: readonly HexCoordinate[],
): TileId[] {
  return coordinates
    .map(keyOfCoordinate)
    .filter((key) => tileIdByKey.has(key))
    .map((key) => requireEntry(tileIdByKey, key))
    .toSorted((left, right) => left - right);
}

function otherEnd(edge: Edge, vertex: VertexId): VertexId {
  return edge.vertices[0] === vertex ? edge.vertices[1] : edge.vertices[0];
}

// @FollowsBlueprint core-projection
export function buildBoardGraph(
  tiles: readonly Tile[],
  playableTiles: ReadonlySet<TileId>,
): BoardGraph {
  const tileIdByKey = new Map(tiles.map((tile) => [keyOfCoordinate(tile.coordinate), tile.id]));
  const corners = new Map<string, Corner>();
  const edgeIdBySide = new Map<string, EdgeId>();
  const edges: Edge[] = [];
  for (const tile of tiles.filter((candidate) => playableTiles.has(candidate.id))) {
    for (const side of HEX_SIDES) {
      const across = stepFrom(tile.coordinate, side.direction);
      const sideKey = keyOfCoordinates([tile.coordinate, across]);
      if (edgeIdBySide.has(sideKey)) continue;
      const [firstFlank, secondFlank] = side.flanks;
      const ends = [
        claimCorner(corners, [tile.coordinate, across, stepFrom(tile.coordinate, firstFlank)]),
        claimCorner(corners, [tile.coordinate, across, stepFrom(tile.coordinate, secondFlank)]),
      ] as const;
      edgeIdBySide.set(sideKey, edges.length);
      edges.push({
        id: edges.length,
        vertices: ends,
        tiles: listTileIds(tileIdByKey, [tile.coordinate, across]),
      });
    }
  }
  const vertices = [...corners.values()].map((corner): Vertex => {
    const touching = edges.filter((edge) => edge.vertices.includes(corner.id));
    return {
      id: corner.id,
      tiles: listTileIds(tileIdByKey, corner.coordinates),
      edges: touching.map((edge) => edge.id),
      neighbours: touching.map((edge) => otherEnd(edge, corner.id)),
    };
  });
  return { vertices, edges, edgeIdBySide };
}
