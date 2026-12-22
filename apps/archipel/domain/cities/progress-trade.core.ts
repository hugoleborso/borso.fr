import type { Refusal } from '../action.types';
import { COMMODITIES, type HandCard, RESOURCES, type TileId } from '../board/board.types';
import { requireVertex } from '../board/board-graph.core';
import { readTerrain } from '../board/coast.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState, PendingDecision } from '../game-state.types';
import { listSeatsAfter, requireSeat } from '../rules/game-access.core';
import { countCards, readCount } from '../rules/hand.core';
import { updateCities, updateCitiesSeat } from './cities-access.core';
import {
  describeEffect,
  listRicherSeats,
  type ProgressEffect,
  raiseDecisions,
} from './progress-effect.core';

export const CARDS_TAKEN_FROM_LEADER = 2;

function hasCommodity(state: GameState, seat: SeatIndex): boolean {
  const { hand } = requireSeat(state, seat);
  return COMMODITIES.some((commodity) => readCount(hand, commodity) > 0);
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function describeForcedExchange(state: GameState, seat: SeatIndex): ProgressEffect {
  const givers = listSeatsAfter(state, seat).filter((other) => hasCommodity(state, other));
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

export function describePlaceMerchant(
  state: GameState,
  seat: SeatIndex,
  tile: TileId,
): ProgressEffect {
  return describeEffect(isMerchantSpot(state, seat, tile) ? null : 'spot-not-legal', (current) =>
    updateCities(current, () => ({ merchant: { tile, seat } })),
  );
}

export function describeCheapTrades(seat: SeatIndex, card: HandCard): ProgressEffect {
  return describeEffect(null, (current) =>
    updateCitiesSeat(current, seat, () => ({ cheapTradeCard: card })),
  );
}
