import type { VertexId } from '../board/board.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { listPathEdges, makeMainPhase, withRoads } from '../rules/game-fixture.test-utils';
import { updateCities, updateCitiesSeat } from './cities-access.core';
import type { CitiesSeatState, CitiesState, Defender, ImprovementTrack } from './cities.types';

export const CITIES_POINT_TARGET = 13;
export const CUT_CORNER = 14;
export const SIX_ROAD_PATH = [0, 1, 2, CUT_CORNER, 19, 29, 30];
export const FIVE_ROAD_PATH = [10, 11, 12, 20, 24, 33];

// @FollowsBlueprint test-fixtures-object-mother
export function makeCitiesMain(seat: SeatIndex = 0): GameState {
  return makeMainPhase(seat, { expansions: ['cities'], pointTarget: CITIES_POINT_TARGET });
}

export function makeCitiesRollPhase(seat: SeatIndex = 0): GameState {
  const main = makeCitiesMain(seat);
  return { ...main, phase: 'roll', turn: { seat, number: 2, hasRolled: false, buildWindow: null } };
}

export function withCities(state: GameState, change: Partial<CitiesState>): GameState {
  return updateCities(state, () => change);
}

export function withCitiesSeat(
  state: GameState,
  seat: SeatIndex,
  change: Partial<CitiesSeatState>,
): GameState {
  return updateCitiesSeat(state, seat, () => change);
}

export function withImprovement(
  state: GameState,
  seat: SeatIndex,
  track: ImprovementTrack,
  level: number,
): GameState {
  return updateCitiesSeat(state, seat, (current) => ({
    improvements: { ...current.improvements, [track]: level },
  }));
}

export function makeDefender(
  seat: SeatIndex,
  vertex: number,
  change: Partial<Defender> = {},
): Defender {
  return { vertex, seat, level: 'basic', isActive: false, hasActedThisTurn: false, ...change };
}

export function withDefenders(state: GameState, defenders: readonly Defender[]): GameState {
  return updateCities(state, (cities) => ({ defenders: [...cities.defenders, ...defenders] }));
}

export function withPath(state: GameState, seat: SeatIndex, path: readonly VertexId[]): GameState {
  return withRoads(state, seat, listPathEdges(state, path));
}

export function withRoadHolder(state: GameState, seat: SeatIndex): GameState {
  return {
    ...withPath(state, seat, SIX_ROAD_PATH),
    awards: { ...state.awards, longestRoad: seat },
  };
}
