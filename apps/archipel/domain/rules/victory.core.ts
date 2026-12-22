import { countCitiesPoints } from '../cities/city-points.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { countIslandBonusPoints } from '../sea/sea-access.core';
import { requireSeat } from './game-access.core';
import { readCount } from './hand.core';

const POINTS_PER_SETTLEMENT = 1;
const POINTS_PER_CITY = 2;
export const POINTS_PER_AWARD = 2;

// @FollowsBlueprint core-decision
export function countPublicVictoryPoints(state: GameState, seat: SeatIndex): number {
  const buildings = state.buildings
    .filter((building) => building.seat === seat)
    .reduce(
      (points, building) =>
        points + (building.kind === 'city' ? POINTS_PER_CITY : POINTS_PER_SETTLEMENT),
      0,
    );
  const awards = [state.awards.longestRoad, state.awards.largestArmy].filter(
    (holder) => holder === seat,
  ).length;
  return (
    buildings +
    awards * POINTS_PER_AWARD +
    countCitiesPoints(state, seat) +
    countIslandBonusPoints(state, seat)
  );
}

export function countVictoryPoints(state: GameState, seat: SeatIndex): number {
  const cards = readCount(requireSeat(state, seat).developmentCards, 'victory-point');
  return countPublicVictoryPoints(state, seat) + cards;
}

export function settleVictory(state: GameState): GameState {
  if (state.turn === null || state.phase === 'build-window') return state;
  const seat = state.turn.seat;
  if (countVictoryPoints(state, seat) < state.settings.pointTarget) return state;
  return { ...state, phase: 'finished', winner: seat, deadlines: [], trades: [], pending: [] };
}
