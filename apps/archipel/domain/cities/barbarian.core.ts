import type { VertexId } from '../board/board.types';
import { requireAt } from '../board/board-graph.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState, PendingDecision } from '../game-state.types';
import { requireSeat } from '../rules/game-access.core';
import {
  countActiveStrength,
  listCitiesOf,
  requireCities,
  updateCities,
  updateCitiesSeat,
} from './cities-access.core';
import { countProgressCards } from './progress-draw.core';

export const BARBARIAN_TRACK_LENGTH = 7;

interface Contribution {
  readonly seat: SeatIndex;
  readonly strength: number;
}

export function countBarbarianStrength(state: Pick<GameState, 'buildings'>): number {
  return state.buildings.filter((building) => building.kind === 'city').length;
}

export function listPillageableCities(state: GameState, seat: SeatIndex): VertexId[] {
  if (requireSeat(state, seat).supply.settlements === 0) return [];
  const { metropolises } = requireCities(state);
  return listCitiesOf(state, seat).filter(
    (city) => !metropolises.some((metropolis) => metropolis.vertex === city),
  );
}

function offerTieRewards(
  state: GameState,
  best: number,
  leaders: readonly Contribution[],
): GameState {
  const decks = Object.values(requireCities(state).progressDecks);
  const left = decks.reduce((total, deck) => total + countProgressCards(deck), 0);
  const decisions = leaders
    .filter((_, index) => best > 0 && index < left)
    .map((leader): PendingDecision => ({ kind: 'choose-progress-reward', seat: leader.seat }));
  return { ...state, pending: [...state.pending, ...decisions] };
}

function rewardDefender(state: GameState, contributions: readonly Contribution[]): GameState {
  const best = Math.max(...contributions.map((contribution) => contribution.strength));
  const leaders = contributions.filter((contribution) => contribution.strength === best);
  if (leaders.length !== 1) return offerTieRewards(state, best, leaders);
  const leader = requireAt(leaders, 0);
  return updateCitiesSeat(state, leader.seat, (current) => ({
    defenderOfTheRealmPoints: current.defenderOfTheRealmPoints + 1,
  }));
}

function startPillage(state: GameState, contributions: readonly Contribution[]): GameState {
  const exposed = contributions.filter(
    (contribution) => listPillageableCities(state, contribution.seat).length > 0,
  );
  const weakest = Math.min(...exposed.map((contribution) => contribution.strength));
  const decisions = exposed
    .filter((contribution) => contribution.strength === weakest)
    .map((contribution): PendingDecision => ({
      kind: 'choose-pillaged-city',
      seat: contribution.seat,
      cities: listPillageableCities(state, contribution.seat),
    }));
  return { ...state, pending: [...state.pending, ...decisions] };
}

function resolveAttack(state: GameState): GameState {
  const contributions = state.seats.map((current) => ({
    seat: current.seat,
    strength: countActiveStrength(state, current.seat),
  }));
  const defense = contributions.reduce((total, contribution) => total + contribution.strength, 0);
  const reset = updateCities(state, (cities) => ({
    barbarianPosition: 0,
    barbarianAttacks: cities.barbarianAttacks + 1,
    defenders: cities.defenders.map((defender) => ({ ...defender, isActive: false })),
  }));
  return defense >= countBarbarianStrength(state)
    ? rewardDefender(reset, contributions)
    : startPillage(reset, contributions);
}

// @FollowsBlueprint core-decision
export function advanceBarbarians(state: GameState): GameState {
  const position = requireCities(state).barbarianPosition + 1;
  return position < BARBARIAN_TRACK_LENGTH
    ? updateCities(state, () => ({ barbarianPosition: position }))
    : resolveAttack(state);
}
