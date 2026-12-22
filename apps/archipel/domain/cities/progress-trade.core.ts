import type { Refusal } from '../action.types';
import { COMMODITIES, type HandCard, RESOURCES, type TileId } from '../board/board.types';
import { requireVertex } from '../board/board-graph.core';
import { readTerrain } from '../board/coast.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState, PendingDecision } from '../game-state.types';
import { listSeatsAfter, requireSeat } from '../rules/game-access.core';
import { countCards, readCount } from '../rules/hand.core';
import { CHEAP_TRADE_RATE, computeTradeRates } from '../rules/trade-rate.core';
import { requireCities, updateCities, updateCitiesSeat } from './cities-access.core';
import {
  describeEffect,
  listRicherSeats,
  type ProgressEffect,
  raiseDecisions,
} from './progress-effect.core';

export const CARDS_TAKEN_FROM_LEADER = 2;

export function hasCommodity(state: GameState, seat: SeatIndex): boolean {
  const { hand } = requireSeat(state, seat);
  return COMMODITIES.some((commodity) => readCount(hand, commodity) > 0);
}

function countResources(state: GameState, seat: SeatIndex): number {
  const { hand } = requireSeat(state, seat);
  return RESOURCES.reduce((total, resource) => total + readCount(hand, resource), 0);
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function describeForcedExchange(state: GameState, seat: SeatIndex): ProgressEffect {
  const givers = listSeatsAfter(state, seat)
    .filter((other) => hasCommodity(state, other))
    .slice(0, countResources(state, seat));
  return describeEffect(givers.length === 0 ? 'invalid-choice' : null, (current) =>
    raiseDecisions(
      current,
      givers.map((giver): PendingDecision => ({ kind: 'give-commodity', seat: giver, to: seat })),
    ),
  );
}

function refuseLeader(state: GameState, seat: SeatIndex, victim: SeatIndex): Refusal | null {
  const isRicher = listRicherSeats(state, seat).includes(victim);
  return isRicher && countCards(requireSeat(state, victim).hand) > 0
    ? null
    : 'invalid-steal-target';
}

export function describeTakeFromLeader(
  state: GameState,
  seat: SeatIndex,
  victim: SeatIndex,
): ProgressEffect {
  return describeEffect(refuseLeader(state, seat, victim), (current) =>
    raiseDecisions(current, [
      {
        kind: 'take-cards',
        seat,
        from: victim,
        count: Math.min(CARDS_TAKEN_FROM_LEADER, countCards(requireSeat(current, victim).hand)),
      },
    ]),
  );
}

export function isMerchantSpot(state: GameState, seat: SeatIndex, tile: TileId): boolean {
  const target = state.board.tiles[tile];
  if (target === undefined) return false;
  const terrain = readTerrain(target.face);
  const isResource = RESOURCES.some((resource) => resource === terrain);
  return (
    isResource &&
    state.buildings.some(
      (building) =>
        building.seat === seat && requireVertex(state.board, building.vertex).tiles.includes(tile),
    )
  );
}

function refuseMerchantTile(state: GameState, seat: SeatIndex, tile: TileId): Refusal | null {
  const { merchant } = requireCities(state);
  const isAlreadyThere = merchant?.tile === tile && merchant.seat === seat;
  return isMerchantSpot(state, seat, tile) && !isAlreadyThere ? null : 'spot-not-legal';
}

export function describePlaceMerchant(
  state: GameState,
  seat: SeatIndex,
  tile: TileId,
): ProgressEffect {
  return describeEffect(refuseMerchantTile(state, seat, tile), (current) =>
    updateCities(current, () => ({ merchant: { tile, seat } })),
  );
}

export function describeCheapTrades(
  state: GameState,
  seat: SeatIndex,
  card: HandCard,
): ProgressEffect {
  const isAlreadyCheap = computeTradeRates(state, seat)[card] <= CHEAP_TRADE_RATE;
  return describeEffect(isAlreadyCheap ? 'invalid-choice' : null, (current) =>
    updateCitiesSeat(current, seat, () => ({ cheapTradeCard: card })),
  );
}
