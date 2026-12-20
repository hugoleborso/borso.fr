import type { Refusal } from '../action.types';
import type { HandCardCounts, VertexId } from '../board/board.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { moveCardsToBank } from '../rules/build-cost.core';
import { findBuilding, refuseBuildingTurn, requireSeat } from '../rules/game-access.core';
import { hasCards } from '../rules/hand.core';
import { decidePlay, type Play } from '../rules/play.core';
import { requireCities, updateCities } from './cities-access.core';
import { countWalls } from './city-points.core';

export const WALLS_PER_SEAT = 3;
export const WALL_COST: HandCardCounts = { brick: 2 };

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function refuseWallSpot(
  state: GameState,
  seat: SeatIndex,
  vertex: VertexId,
): Refusal | null {
  const building = findBuilding(state, vertex);
  if (building?.seat !== seat) return 'not-your-piece';
  if (building.kind !== 'city') return 'city-required';
  if (requireCities(state).cityWalls.includes(vertex)) return 'spot-taken';
  return countWalls(state, seat) === WALLS_PER_SEAT ? 'wall-limit-reached' : null;
}

export function placeWall(state: GameState, vertex: VertexId): GameState {
  return updateCities(state, (cities) => ({ cityWalls: [...cities.cityWalls, vertex] }));
}

function refuseWall(state: GameState, seat: SeatIndex, vertex: VertexId): Refusal | null {
  const spotRefusal = refuseWallSpot(state, seat, vertex);
  if (spotRefusal !== null) return spotRefusal;
  return hasCards(requireSeat(state, seat).hand, WALL_COST) ? null : 'insufficient-resources';
}

export function prepareBuildCityWall(state: GameState, seat: SeatIndex, vertex: VertexId): Play {
  return decidePlay(refuseBuildingTurn(state, seat) ?? refuseWall(state, seat, vertex), () =>
    placeWall(moveCardsToBank(state, seat, WALL_COST), vertex),
  );
}
