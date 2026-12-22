import type { Refusal } from '../action.types';
import type { EdgeId, HandCardCounts, VertexId } from '../board/board.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState, SeatState } from '../game-state.types';
import { settleLongestRoad } from './award.core';
import { BUILD_COSTS, canAfford, moveCardsToBank, payFor } from './build-cost.core';
import { hasCards } from './hand.core';
import { findBuilding, refuseBuildingTurn, requireSeat, updateSeat } from './game-access.core';
import {
  isEdgeOnNetwork,
  isVertexOnNetwork,
  refuseRoadSpot,
  refuseSettlementSpot,
} from './placement.core';
import { decidePlay, type Play } from './play.core';

function changeSupply(
  state: GameState,
  seat: SeatIndex,
  change: Partial<SeatState['supply']>,
): GameState {
  return updateSeat(state, seat, (current) => ({
    ...current,
    supply: { ...current.supply, ...change },
  }));
}

function refuseSettlement(state: GameState, seat: SeatIndex, vertex: VertexId): Refusal | null {
  const spotRefusal = refuseSettlementSpot(state, vertex);
  if (spotRefusal !== null) return spotRefusal;
  if (!isVertexOnNetwork(state, seat, vertex)) return 'not-connected-to-network';
  if (requireSeat(state, seat).supply.settlements === 0) return 'no-pieces-left';
  return canAfford(state, seat, 'settlement') ? null : 'insufficient-resources';
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareSettlement(state: GameState, seat: SeatIndex, vertex: VertexId): Play {
  return decidePlay(
    refuseBuildingTurn(state, seat) ?? refuseSettlement(state, seat, vertex),
    () => {
      const paid = payFor(state, seat, 'settlement');
      const supply = requireSeat(state, seat).supply;
      const placed = changeSupply(paid, seat, { settlements: supply.settlements - 1 });
      return settleLongestRoad({
        ...placed,
        buildings: [...placed.buildings, { vertex, seat, kind: 'settlement' }],
      });
    },
  );
}

function refuseRoad(state: GameState, seat: SeatIndex, edge: EdgeId): Refusal | null {
  const spotRefusal = refuseRoadSpot(state, edge);
  if (spotRefusal !== null) return spotRefusal;
  if (!isEdgeOnNetwork(state, seat, edge)) return 'not-connected-to-network';
  const current = requireSeat(state, seat);
  if (current.supply.roads === 0) return 'no-pieces-left';
  return current.freeRoads > 0 || canAfford(state, seat, 'road') ? null : 'insufficient-resources';
}

export function prepareRoad(state: GameState, seat: SeatIndex, edge: EdgeId): Play {
  return decidePlay(refuseBuildingTurn(state, seat) ?? refuseRoad(state, seat, edge), () => {
    const current = requireSeat(state, seat);
    const isFree = current.freeRoads > 0;
    const paid = isFree ? state : payFor(state, seat, 'road');
    const placed = updateSeat(paid, seat, (holder) => ({
      ...holder,
      freeRoads: isFree ? holder.freeRoads - 1 : holder.freeRoads,
      supply: { ...holder.supply, roads: holder.supply.roads - 1 },
    }));
    return settleLongestRoad({ ...placed, roads: [...placed.roads, { edge, seat }] });
  });
}

export function refuseCity(
  state: GameState,
  seat: SeatIndex,
  vertex: VertexId,
  cost: HandCardCounts = BUILD_COSTS.city,
): Refusal | null {
  const building = findBuilding(state, vertex);
  if (building === null) return 'spot-not-legal';
  if (building.seat !== seat) return 'not-your-piece';
  if (building.kind === 'city') return 'spot-taken';
  if (requireSeat(state, seat).supply.cities === 0) return 'no-pieces-left';
  return hasCards(requireSeat(state, seat).hand, cost) ? null : 'insufficient-resources';
}

export function upgradeToCity(
  state: GameState,
  seat: SeatIndex,
  vertex: VertexId,
  cost: HandCardCounts = BUILD_COSTS.city,
): GameState {
  const paid = moveCardsToBank(state, seat, cost);
  const supply = requireSeat(state, seat).supply;
  const placed = changeSupply(paid, seat, {
    cities: supply.cities - 1,
    settlements: supply.settlements + 1,
  });
  return {
    ...placed,
    buildings: placed.buildings.map((building) =>
      building.vertex === vertex ? { ...building, kind: 'city' } : building,
    ),
  };
}

export function prepareCity(state: GameState, seat: SeatIndex, vertex: VertexId): Play {
  return decidePlay(refuseBuildingTurn(state, seat) ?? refuseCity(state, seat, vertex), () =>
    upgradeToCity(state, seat, vertex),
  );
}
