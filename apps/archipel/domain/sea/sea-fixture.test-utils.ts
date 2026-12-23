import type { EdgeId, TileId, VertexId } from '../board/board.types';
import { requireEdge, requireTile, requireVertex } from '../board/board-graph.core';
import { isLandTile, readTerrain } from '../board/coast.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { makeMainPhase } from '../rules/game-fixture.test-utils';
import { findIslandOfVertex } from './island.core';
import { isSeaEdge, requireSea } from './sea-access.core';
import type { SeaState } from './sea.types';

export const MAIN_ISLAND = 13;

// @FollowsBlueprint test-fixtures-object-mother
export function makeSeaMain(seat: SeatIndex = 0): GameState {
  return makeMainPhase(seat, { expansions: ['sea'] });
}

export function withSea(state: GameState, change: Partial<SeaState>): GameState {
  return { ...state, sea: { ...requireSea(state), ...change } };
}

export function withShips(state: GameState, seat: SeatIndex, edges: readonly EdgeId[]): GameState {
  const sea = requireSea(state);
  return withSea(state, { ships: [...sea.ships, ...edges.map((edge) => ({ edge, seat }))] });
}

export function listSeaEdgesAt(state: GameState, vertex: VertexId): EdgeId[] {
  return requireVertex(state.board, vertex).edges.filter((edge) => isSeaEdge(state.board, edge));
}

export function otherEnd(state: GameState, edge: EdgeId, vertex: VertexId): VertexId {
  const [first, second] = requireEdge(state.board, edge).vertices;
  return first === vertex ? second : first;
}

export function isOnIsland(state: GameState, vertex: VertexId, island: number): boolean {
  return findIslandOfVertex(state.board, vertex) === island;
}

export function listCoastalVertices(state: GameState, island: number): VertexId[] {
  return state.board.vertices
    .filter(
      (vertex) =>
        isOnIsland(state, vertex.id, island) && listSeaEdgesAt(state, vertex.id).length > 0,
    )
    .map((vertex) => vertex.id);
}

export function getSeaPath(
  state: GameState,
  start: VertexId,
  isGoal: (vertex: VertexId) => boolean,
): VertexId[] {
  const queue: VertexId[][] = [[start]];
  const seen = new Set([start]);
  while (queue.length > 0) {
    const path = queue.shift() ?? [];
    const last = path.at(-1) ?? start;
    if (last !== start && isGoal(last)) return path;
    for (const edge of listSeaEdgesAt(state, last)) {
      const next = otherEnd(state, edge, last);
      if (!seen.has(next)) {
        seen.add(next);
        queue.push([...path, next]);
      }
    }
  }
  throw new Error(`No sea path from ${start}`);
}

export function listTilesOf(state: GameState, terrain: string): TileId[] {
  return state.board.tiles
    .filter((tile) => readTerrain(tile.face) === terrain)
    .map((tile) => tile.id);
}

export function listHiddenTiles(state: GameState): TileId[] {
  return state.board.tiles.filter((tile) => tile.face.kind === 'hidden').map((tile) => tile.id);
}

export function listVerticesOfTile(state: GameState, tile: TileId): VertexId[] {
  return state.board.vertices
    .filter((vertex) => vertex.tiles.includes(tile))
    .map((vertex) => vertex.id);
}

export function isLandVertex(state: GameState, vertex: VertexId): boolean {
  return requireVertex(state.board, vertex).tiles.some((tile) =>
    isLandTile(requireTile(state.board, tile)),
  );
}
