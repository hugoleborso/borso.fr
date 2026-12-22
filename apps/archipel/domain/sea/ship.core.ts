import type { Refusal } from '../action.types';
import type { EdgeId, HandCardCounts, VertexId } from '../board/board.types';
import { requireEdge } from '../board/board-graph.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { settleLongestRoad } from '../rules/award.core';
import { moveCardsToBank } from '../rules/build-cost.core';
import {
  findBuilding,
  findRoad,
  refuseBuildingTurn,
  refuseTurnAction,
  requireSeat,
  updateSeat,
} from '../rules/game-access.core';
import { hasCards } from '../rules/hand.core';
import { isEdgeOnNetwork } from '../rules/placement.core';
import { decidePlay, type Play } from '../rules/play.core';
import { findShip, isBesidePirate, isSeaEdge, requireSea, updateSea } from './sea-access.core';
import type { Ship } from './sea.types';

export const SHIP_COST: HandCardCounts = { wood: 1, wool: 1 };

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function refuseShipSpot(state: GameState, seat: SeatIndex, edge: EdgeId): Refusal | null {
  if (state.board.edges[edge] === undefined) return 'spot-not-legal';
  if (!isSeaEdge(state.board, edge)) return 'not-coastal';
  if (findRoad(state, edge) !== null || findShip(state, edge) !== null) return 'spot-taken';
  if (isBesidePirate(state, edge)) return 'pirate-blocks';
  return isEdgeOnNetwork(state, seat, edge) ? null : 'not-connected-to-network';
}

function refuseShip(state: GameState, seat: SeatIndex, edge: EdgeId): Refusal | null {
  const spotRefusal = refuseShipSpot(state, seat, edge);
  if (spotRefusal !== null) return spotRefusal;
  const current = requireSeat(state, seat);
  if (current.supply.ships === 0) return 'no-pieces-left';
  return hasCards(current.hand, SHIP_COST) ? null : 'insufficient-resources';
}

export function prepareShip(state: GameState, seat: SeatIndex, edge: EdgeId): Play {
  return decidePlay(refuseBuildingTurn(state, seat) ?? refuseShip(state, seat, edge), () => {
    const placed = updateSeat(moveCardsToBank(state, seat, SHIP_COST), seat, (current) => ({
      ...current,
      supply: { ...current.supply, ships: current.supply.ships - 1 },
      thisTurn: { ...current.thisTurn, shipsPlaced: [...current.thisTurn.shipsPlaced, edge] },
    }));
    return settleLongestRoad(
      updateSea(placed, (sea) => ({ ...sea, ships: [...sea.ships, { edge, seat }] })),
    );
  });
}

function isAnchored(state: GameState, ship: Ship, vertex: VertexId): boolean {
  if (findBuilding(state, vertex)?.seat === ship.seat) return true;
  const isTouching = (edge: EdgeId): boolean =>
    edge !== ship.edge && requireEdge(state.board, edge).vertices.includes(vertex);
  return (
    state.roads.some((road) => road.seat === ship.seat && isTouching(road.edge)) ||
    requireSea(state).ships.some((other) => other.seat === ship.seat && isTouching(other.edge))
  );
}

export function isShipOpen(state: GameState, ship: Ship): boolean {
  return requireEdge(state.board, ship.edge).vertices.some(
    (vertex) => !isAnchored(state, ship, vertex),
  );
}

function withoutShip(state: GameState, edge: EdgeId): GameState {
  return updateSea(state, (sea) => ({
    ...sea,
    ships: sea.ships.filter((ship) => ship.edge !== edge),
  }));
}

function refuseMoveShip(
  state: GameState,
  seat: SeatIndex,
  origin: EdgeId,
  destination: EdgeId,
): Refusal | null {
  const ship = findShip(state, origin);
  if (ship === null) return 'spot-not-legal';
  if (ship.seat !== seat) return 'not-your-piece';
  const { thisTurn } = requireSeat(state, seat);
  const isFresh = thisTurn.shipsPlaced.includes(origin);
  if (thisTurn.hasMovedShip || isFresh || destination === origin || !isShipOpen(state, ship)) {
    return 'ship-not-movable';
  }
  if (isBesidePirate(state, origin)) return 'pirate-blocks';
  return refuseShipSpot(withoutShip(state, origin), seat, destination);
}

export function prepareMoveShip(
  state: GameState,
  seat: SeatIndex,
  origin: EdgeId,
  destination: EdgeId,
): Play {
  return decidePlay(
    refuseTurnAction(state, seat, ['main']) ?? refuseMoveShip(state, seat, origin, destination),
    () => {
      const moved = updateSea(state, (sea) => ({
        ...sea,
        ships: sea.ships.map((ship) =>
          ship.edge === origin ? { ...ship, edge: destination } : ship,
        ),
      }));
      return settleLongestRoad(
        updateSeat(moved, seat, (current) => ({
          ...current,
          thisTurn: { ...current.thisTurn, hasMovedShip: true },
        })),
      );
    },
  );
}
