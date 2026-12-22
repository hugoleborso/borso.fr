import type { Board, TileId, VertexId } from '../board/board.types';
import { requireTile, requireVertex } from '../board/board-graph.core';
import { isLandTile } from '../board/coast.core';
import { areNeighbours } from '../board/hex-grid.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { updateSea } from './sea-access.core';

function spreadIsland(board: Board, island: ReadonlySet<TileId>): ReadonlySet<TileId> {
  const members = [...island].map((member) => requireTile(board, member).coordinate);
  const reached = board.tiles
    .filter(
      (tile) =>
        isLandTile(tile) &&
        members.some((coordinate) => areNeighbours(coordinate, tile.coordinate)),
    )
    .map((tile) => tile.id);
  const grown = new Set([...island, ...reached]);
  return grown.size === island.size ? island : spreadIsland(board, grown);
}

// @FollowsBlueprint core-decision
export function findIslandOfVertex(board: Board, vertex: VertexId): number | null {
  const first = requireVertex(board, vertex).tiles.find((tile) =>
    isLandTile(requireTile(board, tile)),
  );
  if (first === undefined) return null;
  return Math.min(...spreadIsland(board, new Set([first])));
}

function hasBuildingOnIsland(state: GameState, seat: SeatIndex, island: number): boolean {
  return state.buildings.some(
    (building) =>
      building.seat === seat && findIslandOfVertex(state.board, building.vertex) === island,
  );
}

export function awardIslandBonus(
  before: GameState,
  after: GameState,
  seat: SeatIndex,
  vertex: VertexId,
): GameState {
  const island = findIslandOfVertex(before.board, vertex);
  if (island === null || hasBuildingOnIsland(before, seat, island)) return after;
  return updateSea(after, (sea) => ({
    ...sea,
    islandBonuses: [...sea.islandBonuses, { seat, island }],
  }));
}
