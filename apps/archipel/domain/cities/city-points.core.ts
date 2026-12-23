import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import type { Merchant } from './cities.types';

export const POINTS_PER_METROPOLIS = 2;
export const MERCHANT_POINTS = 1;
export const HAND_LIMIT_BONUS_PER_WALL = 2;

// @FollowsBlueprint core-decision
export function countWalls(
  state: Pick<GameState, 'cities' | 'buildings'>,
  seat: SeatIndex,
): number {
  const { cities } = state;
  if (cities === null) return 0;
  return state.buildings.filter(
    (building) => building.seat === seat && cities.cityWalls.includes(building.vertex),
  ).length;
}

export function countWallBonus(
  state: Pick<GameState, 'cities' | 'buildings'>,
  seat: SeatIndex,
): number {
  return countWalls(state, seat) * HAND_LIMIT_BONUS_PER_WALL;
}

export function countMerchantPoints(
  state: { readonly cities: { readonly merchant: Merchant | null } | null },
  seat: SeatIndex,
): number {
  return state.cities?.merchant?.seat === seat ? MERCHANT_POINTS : 0;
}

export function countCitiesPoints(state: Pick<GameState, 'cities'>, seat: SeatIndex): number {
  if (state.cities === null) return 0;
  const metropolises = state.cities.metropolises.filter(
    (metropolis) => metropolis.seat === seat,
  ).length;
  const seatPoints = state.cities.seats
    .filter((entry) => entry.seat === seat)
    .reduce(
      (points, entry) => points + entry.progressVictoryPoints + entry.defenderOfTheRealmPoints,
      0,
    );
  return metropolises * POINTS_PER_METROPOLIS + seatPoints + countMerchantPoints(state, seat);
}
