import type { Refusal } from '../action.types';
import type { EdgeId, VertexId } from '../board/board.types';
import { requireEdge, requireVertex } from '../board/board-graph.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState, PendingDecision, Road } from '../game-state.types';
import { settleLongestRoad } from '../rules/award.core';
import { DISCARD_SHARE_DIVISOR } from '../rules/blocker.core';
import {
  findBuilding,
  findRoad,
  listSeatsAfter,
  requireSeat,
  updateSeat,
} from '../rules/game-access.core';
import { countCards } from '../rules/hand.core';
import { isVertexOnNetwork } from '../rules/placement.core';
import { findDefender, readCitiesSeat, requireCities, updateCities } from './cities-access.core';
import { countProgressCards } from './progress-draw.core';
import {
  describeEffect,
  listRicherSeats,
  listSeatsAsRich,
  type ProgressEffect,
  raiseDecisions,
} from './progress-effect.core';

export const GIFT_CARDS = 2;
export const SABOTAGE_MINIMUM_HAND = 2;

function isOtherSeat(state: GameState, seat: SeatIndex, victim: SeatIndex): boolean {
  return listSeatsAfter(state, seat).includes(victim);
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function describeDesertDefender(
  state: GameState,
  seat: SeatIndex,
  victim: SeatIndex,
): ProgressEffect {
  const hasDefender = requireCities(state).defenders.some((defender) => defender.seat === victim);
  return describeEffect(
    isOtherSeat(state, seat, victim) && hasDefender ? null : 'invalid-choice',
    (current) => raiseDecisions(current, [{ kind: 'remove-defender', seat: victim, for: seat }]),
  );
}

function isEndHeld(state: GameState, road: Road, end: VertexId): boolean {
  if (findBuilding(state, end)?.seat === road.seat) return true;
  return requireVertex(state.board, end).edges.some(
    (edge) => edge !== road.edge && findRoad(state, edge)?.seat === road.seat,
  );
}

function refuseRoadRemoval(state: GameState, edge: EdgeId): Refusal | null {
  const road = findRoad(state, edge);
  if (road === null) return 'spot-not-legal';
  const ends = requireEdge(state.board, edge).vertices;
  return ends.every((end) => isEndHeld(state, road, end)) ? 'invalid-choice' : null;
}

function removeRoad(state: GameState, seat: SeatIndex, edge: EdgeId): GameState {
  const lifted = state.roads.filter((road) => road.edge === edge);
  const cleared: GameState = { ...state, roads: state.roads.filter((road) => road.edge !== edge) };
  const returned = lifted.reduce(
    (current, road) =>
      updateSeat(current, road.seat, (holder) => ({
        ...holder,
        supply: { ...holder.supply, roads: holder.supply.roads + 1 },
        freeRoads: road.seat === seat ? holder.freeRoads + 1 : holder.freeRoads,
      })),
    cleared,
  );
  return settleLongestRoad(returned);
}

export function describeRemoveRoad(
  state: GameState,
  seat: SeatIndex,
  edge: EdgeId,
): ProgressEffect {
  return describeEffect(refuseRoadRemoval(state, edge), (current) =>
    removeRoad(current, seat, edge),
  );
}

function refuseDisplaceDefender(
  state: GameState,
  seat: SeatIndex,
  vertex: VertexId,
): Refusal | null {
  const target = findDefender(state, vertex);
  if (target === null || target.seat === seat) return 'invalid-choice';
  return isVertexOnNetwork(state, seat, vertex) ? null : 'not-connected-to-network';
}

export function describeDisplaceDefender(
  state: GameState,
  seat: SeatIndex,
  vertex: VertexId,
): ProgressEffect {
  return describeEffect(refuseDisplaceDefender(state, seat, vertex), (current) => {
    const { defenders } = requireCities(current);
    const decisions = defenders
      .filter((defender) => defender.vertex === vertex)
      .map((defender): PendingDecision => ({
        kind: 'relocate-defender',
        seat: defender.seat,
        from: vertex,
        level: defender.level,
      }));
    const removed = updateCities(current, () => ({
      defenders: defenders.filter((defender) => defender.vertex !== vertex),
    }));
    return raiseDecisions(settleLongestRoad(removed), decisions);
  });
}

export function describeSabotage(state: GameState, seat: SeatIndex): ProgressEffect {
  const decisions = listSeatsAsRich(state, seat)
    .map((victim) => ({ victim, held: countCards(requireSeat(state, victim).hand) }))
    .filter(({ held }) => held >= SABOTAGE_MINIMUM_HAND)
    .map(({ victim, held }): PendingDecision => ({
      kind: 'discard',
      seat: victim,
      count: Math.floor(held / DISCARD_SHARE_DIVISOR),
      cause: 'sabotage',
    }));
  return describeEffect(decisions.length === 0 ? 'invalid-choice' : null, (current) =>
    raiseDecisions(current, decisions),
  );
}

export function describeSpy(state: GameState, seat: SeatIndex, victim: SeatIndex): ProgressEffect {
  const isTarget =
    isOtherSeat(state, seat, victim) &&
    countProgressCards(readCitiesSeat(state, victim).progressCards) > 0;
  return describeEffect(isTarget ? null : 'invalid-choice', (current) =>
    raiseDecisions(current, [{ kind: 'take-progress-card', seat, from: victim }]),
  );
}

export function describeCollectGifts(state: GameState, seat: SeatIndex): ProgressEffect {
  const decisions = listRicherSeats(state, seat)
    .map((giver) => ({ giver, held: countCards(requireSeat(state, giver).hand) }))
    .filter(({ held }) => held > 0)
    .map(({ giver, held }): PendingDecision => ({
      kind: 'give-cards',
      seat: giver,
      to: seat,
      count: Math.min(GIFT_CARDS, held),
    }));
  return describeEffect(decisions.length === 0 ? 'invalid-choice' : null, (current) =>
    raiseDecisions(current, decisions),
  );
}
