import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { makeMainPhase } from '../rules/game-fixture.test-utils';
import { updateCities, updateCitiesSeat } from './cities-access.core';
import type { CitiesSeatState, CitiesState, Defender, ImprovementTrack } from './cities.types';

export const CITIES_POINT_TARGET = 13;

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
