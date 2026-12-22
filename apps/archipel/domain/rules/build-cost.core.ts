import type { HandCardCounts } from '../board/board.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { requireSeat, updateSeat } from './game-access.core';
import { addCards, hasCards, removeCards } from './hand.core';

export const PURCHASES = ['road', 'settlement', 'city', 'development-card'] as const;
export type Purchase = (typeof PURCHASES)[number];

export const BUILD_COSTS: Readonly<Record<Purchase, HandCardCounts>> = {
  road: { wood: 1, brick: 1 },
  settlement: { wood: 1, brick: 1, wheat: 1, wool: 1 },
  city: { wheat: 2, ore: 3 },
  'development-card': { wool: 1, wheat: 1, ore: 1 },
};

// @FollowsBlueprint core-lookup-table
export function canAfford(state: GameState, seat: SeatIndex, purchase: Purchase): boolean {
  return hasCards(requireSeat(state, seat).hand, BUILD_COSTS[purchase]);
}

export function moveCardsToBank(
  state: GameState,
  seat: SeatIndex,
  cards: HandCardCounts,
): GameState {
  return {
    ...updateSeat(state, seat, (current) => ({
      ...current,
      hand: removeCards(current.hand, cards),
    })),
    bank: addCards(state.bank, cards),
  };
}

export function moveCardsFromBank(
  state: GameState,
  seat: SeatIndex,
  cards: HandCardCounts,
): GameState {
  return {
    ...updateSeat(state, seat, (current) => ({ ...current, hand: addCards(current.hand, cards) })),
    bank: removeCards(state.bank, cards),
  };
}

export function moveCardsBetweenSeats(
  state: GameState,
  giver: SeatIndex,
  taker: SeatIndex,
  cards: HandCardCounts,
): GameState {
  const taken = updateSeat(state, giver, (current) => ({
    ...current,
    hand: removeCards(current.hand, cards),
  }));
  return updateSeat(taken, taker, (current) => ({
    ...current,
    hand: addCards(current.hand, cards),
  }));
}

export function payFor(state: GameState, seat: SeatIndex, purchase: Purchase): GameState {
  return moveCardsToBank(state, seat, BUILD_COSTS[purchase]);
}
