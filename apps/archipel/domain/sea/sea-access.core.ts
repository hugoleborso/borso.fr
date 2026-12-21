import type { Board, EdgeId } from '../board/board.types';
import { requireEdge, requireTile } from '../board/board-graph.core';
import { isSeaTile } from '../board/coast.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';
import type { SeaState, Ship } from './sea.types';

export const ISLAND_BONUS_POINTS = 1;

// @FollowsBlueprint core-decision
export function requireSea(state: Pick<GameState, 'sea'>): SeaState {
  if (state.sea === null) throw new IllegalStateError('The sea expansion is off in this game');
  return state.sea;
}

export function updateSea(state: GameState, update: (sea: SeaState) => SeaState): GameState {
  return { ...state, sea: update(requireSea(state)) };
}

export interface ShipsOnTable {
  readonly sea: Pick<SeaState, 'ships'> | null;
}

export function findShip(state: ShipsOnTable, edge: EdgeId): Ship | null {
  return state.sea?.ships.find((ship) => ship.edge === edge) ?? null;
}

export function listShipEdges(state: ShipsOnTable, seat: SeatIndex): EdgeId[] {
  if (state.sea === null) return [];
  return state.sea.ships.filter((ship) => ship.seat === seat).map((ship) => ship.edge);
}

export function countIslandBonusPoints(state: Pick<GameState, 'sea'>, seat: SeatIndex): number {
  if (state.sea === null) return 0;
  return state.sea.islandBonuses
    .filter((bonus) => bonus.seat === seat)
    .reduce((points) => points + ISLAND_BONUS_POINTS, 0);
}

export function isSeaEdge(board: Pick<Board, 'tiles' | 'edges'>, edge: EdgeId): boolean {
  return requireEdge(board, edge).tiles.some((tile) => isSeaTile(requireTile(board, tile)));
}

export function isBesidePirate(state: Pick<GameState, 'board' | 'sea'>, edge: EdgeId): boolean {
  const pirate = requireSea(state).pirate;
  return requireEdge(state.board, edge).tiles.some((tile) => tile === pirate);
}
