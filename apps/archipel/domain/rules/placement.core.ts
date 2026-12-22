import type { Refusal } from '../action.types';
import type { EdgeId, VertexId } from '../board/board.types';
import { requireEdge, requireTile } from '../board/board-graph.core';
import { isLandTile } from '../board/coast.core';
import {
  type DefendersOnTable,
  isDefenderOn,
  listRivalDefenderVertices,
} from '../cities/cities-access.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { findShip, listShipEdges, type ShipsOnTable } from '../sea/sea-access.core';
import { findBuilding, findRoad } from './game-access.core';

export type PlacementTable = Pick<GameState, 'board' | 'buildings' | 'roads'> &
  ShipsOnTable &
  DefendersOnTable;

function isOnLand(state: Pick<GameState, 'board'>, tiles: readonly number[]): boolean {
  return tiles.some((tile) => isLandTile(requireTile(state.board, tile)));
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function refuseSettlementSpot(state: PlacementTable, vertex: VertexId): Refusal | null {
  const spot = state.board.vertices[vertex];
  if (spot === undefined || !isOnLand(state, spot.tiles)) return 'spot-not-legal';
  if (findBuilding(state, vertex) !== null || isDefenderOn(state, vertex)) return 'spot-taken';
  if (spot.neighbours.some((neighbour) => findBuilding(state, neighbour) !== null)) {
    return 'distance-rule';
  }
  return null;
}

export function refuseRoadSpot(state: PlacementTable, edge: EdgeId): Refusal | null {
  const spot = state.board.edges[edge];
  if (spot === undefined || !isOnLand(state, spot.tiles)) return 'spot-not-legal';
  if (findRoad(state, edge) !== null || findShip(state, edge) !== null) return 'spot-taken';
  return null;
}

function listNetworkEdges(state: PlacementTable, seat: SeatIndex): EdgeId[] {
  const roads = state.roads.filter((road) => road.seat === seat).map((road) => road.edge);
  return [...roads, ...listShipEdges(state, seat)];
}

export function isVertexOnNetwork(
  state: PlacementTable,
  seat: SeatIndex,
  vertex: VertexId,
): boolean {
  return listNetworkEdges(state, seat).some((edge) =>
    requireEdge(state.board, edge).vertices.includes(vertex),
  );
}

export function isEdgeOnNetwork(state: PlacementTable, seat: SeatIndex, edge: EdgeId): boolean {
  return requireEdge(state.board, edge).vertices.some((end) => {
    const building = findBuilding(state, end);
    if (building !== null) return building.seat === seat;
    if (listRivalDefenderVertices(state, seat).includes(end)) return false;
    return listNetworkEdges(state, seat).some((owned) =>
      requireEdge(state.board, owned).vertices.includes(end),
    );
  });
}
