import type { Refusal } from '../action.types';
import type { Commodity } from '../board/board.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { moveCardsToBank } from '../rules/build-cost.core';
import { refuseBuildingTurn, requireSeat } from '../rules/game-access.core';
import { readCount } from '../rules/hand.core';
import { decidePlay, type Play } from '../rules/play.core';
import {
  listCitiesOf,
  readCitiesSeat,
  requireCities,
  updateCities,
  updateCitiesSeat,
} from './cities-access.core';
import type { ImprovementTrack } from './cities.types';

export const TRACK_COMMODITIES: Readonly<Record<ImprovementTrack, Commodity>> = {
  science: 'paper',
  trade: 'cloth',
  politics: 'coin',
};

export const TOP_IMPROVEMENT_LEVEL = 5;
export const METROPOLIS_LEVEL = 4;

export function readImprovement(
  state: Pick<GameState, 'cities'>,
  seat: SeatIndex,
  track: ImprovementTrack,
): number {
  return readCitiesSeat(state, seat).improvements[track];
}

export function computeImprovementCost(level: number, discount = 0): number {
  return level + 1 - discount;
}

function readImprovementCost(
  state: GameState,
  seat: SeatIndex,
  track: ImprovementTrack,
  discount: number,
): number {
  return computeImprovementCost(readImprovement(state, seat, track), discount);
}

export function refuseImprovement(
  state: GameState,
  seat: SeatIndex,
  track: ImprovementTrack,
  discount = 0,
): Refusal | null {
  const level = readImprovement(state, seat, track);
  if (level === TOP_IMPROVEMENT_LEVEL) return 'improvement-maxed';
  if (listCitiesOf(state, seat).length === 0) return 'city-required';
  const held = readCount(requireSeat(state, seat).hand, TRACK_COMMODITIES[track]);
  return held >= readImprovementCost(state, seat, track, discount)
    ? null
    : 'insufficient-resources';
}

function settleMetropolis(state: GameState, seat: SeatIndex, track: ImprovementTrack): GameState {
  const level = readImprovement(state, seat, track);
  if (level < METROPOLIS_LEVEL) return state;
  const { metropolises } = requireCities(state);
  const holder = metropolises.find((metropolis) => metropolis.track === track);
  if (holder !== undefined && readImprovement(state, holder.seat, track) >= level) return state;
  const vertex = listCitiesOf(state, seat).find(
    (city) => !metropolises.some((metropolis) => metropolis.vertex === city),
  );
  if (vertex === undefined) return state;
  return updateCities(state, () => ({
    metropolises: [
      ...metropolises.filter((metropolis) => metropolis.track !== track),
      { track, vertex, seat },
    ],
  }));
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareImproveCity(
  state: GameState,
  seat: SeatIndex,
  track: ImprovementTrack,
): Play {
  return decidePlay(refuseBuildingTurn(state, seat) ?? refuseImprovement(state, seat, track), () =>
    improve(state, seat, track),
  );
}

export function improve(
  state: GameState,
  seat: SeatIndex,
  track: ImprovementTrack,
  discount = 0,
): GameState {
  const level = readImprovement(state, seat, track);
  const cost = readImprovementCost(state, seat, track, discount);
  const paid = moveCardsToBank(state, seat, { [TRACK_COMMODITIES[track]]: cost });
  const improved = updateCitiesSeat(paid, seat, (current) => ({
    improvements: { ...current.improvements, [track]: level + 1 },
  }));
  return settleMetropolis(improved, seat, track);
}
