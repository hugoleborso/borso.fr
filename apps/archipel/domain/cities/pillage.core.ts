import type { Refusal } from '../action.types';
import type { VertexId } from '../board/board.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { updateSeat } from '../rules/game-access.core';
import { decidePlay, type Play } from '../rules/play.core';
import {
  dropCitiesDecision,
  refuseCitiesDecision,
  requireCitiesDecision,
  updateCities,
} from './cities-access.core';
import { continueCitiesRoll } from './cities-roll.core';

function refusePillage(state: GameState, seat: SeatIndex, vertex: VertexId): Refusal | null {
  const decisionRefusal = refuseCitiesDecision(state, seat, 'choose-pillaged-city');
  if (decisionRefusal !== null) return decisionRefusal;
  const { cities } = requireCitiesDecision(state, seat, 'choose-pillaged-city');
  return cities.includes(vertex) ? null : 'invalid-choice';
}

function reduceCity(state: GameState, seat: SeatIndex, vertex: VertexId): GameState {
  const downgraded = updateSeat(state, seat, (current) => ({
    ...current,
    supply: {
      ...current.supply,
      cities: current.supply.cities + 1,
      settlements: current.supply.settlements - 1,
    },
  }));
  const walled = updateCities(downgraded, (cities) => ({
    cityWalls: cities.cityWalls.filter((wall) => wall !== vertex),
  }));
  return {
    ...walled,
    buildings: walled.buildings.map((building) =>
      building.vertex === vertex ? { ...building, kind: 'settlement' } : building,
    ),
  };
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareChoosePillagedCity(
  state: GameState,
  seat: SeatIndex,
  vertex: VertexId,
): Play {
  return decidePlay(refusePillage(state, seat, vertex), () => {
    const resolved = dropCitiesDecision(
      reduceCity(state, seat, vertex),
      seat,
      'choose-pillaged-city',
    );
    return resolved.pending.length === 0 ? continueCitiesRoll(resolved) : resolved;
  });
}
