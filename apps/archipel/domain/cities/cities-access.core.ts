import type { Refusal } from '../action.types';
import type { VertexId } from '../board/board.types';
import { requireAt } from '../board/board-graph.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState, PendingDecision } from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';
import type {
  CitiesDecision,
  CitiesSeatState,
  CitiesState,
  Defender,
  DefenderLevel,
} from './cities.types';

export const DEFENDER_STRENGTH: Readonly<Record<DefenderLevel, number>> = {
  basic: 1,
  strong: 2,
  mighty: 3,
};

export type CitiesDecisionOf<TKind extends CitiesDecision['kind']> = Extract<
  PendingDecision,
  { readonly kind: TKind }
>;

// @FollowsBlueprint core-decision
export function requireCities(state: Pick<GameState, 'cities'>): CitiesState {
  if (state.cities === null) throw new IllegalStateError('The city expansion is off in this game');
  return state.cities;
}

export function readCitiesSeat(state: Pick<GameState, 'cities'>, seat: SeatIndex): CitiesSeatState {
  return requireAt(requireCities(state).seats, seat);
}

export function updateCities(
  state: GameState,
  update: (cities: CitiesState) => Partial<CitiesState>,
): GameState {
  const cities = requireCities(state);
  return { ...state, cities: { ...cities, ...update(cities) } };
}

export function updateCitiesSeat(
  state: GameState,
  seat: SeatIndex,
  update: (current: CitiesSeatState) => Partial<CitiesSeatState>,
): GameState {
  return updateCities(state, (cities) => ({
    seats: cities.seats.map((current) =>
      current.seat === seat ? { ...current, ...update(current) } : current,
    ),
  }));
}

export function findDefender(state: Pick<GameState, 'cities'>, vertex: VertexId): Defender | null {
  return requireCities(state).defenders.find((defender) => defender.vertex === vertex) ?? null;
}

export interface DefendersOnTable {
  readonly cities: Pick<CitiesState, 'defenders'> | null;
}

export function isDefenderOn(state: DefendersOnTable, vertex: VertexId): boolean {
  return state.cities?.defenders.some((defender) => defender.vertex === vertex) ?? false;
}

export function listRivalDefenderVertices(state: DefendersOnTable, seat: SeatIndex): VertexId[] {
  if (state.cities === null) return [];
  return state.cities.defenders
    .filter((defender) => defender.seat !== seat)
    .map((defender) => defender.vertex);
}

export function requireDefender(state: Pick<GameState, 'cities'>, vertex: VertexId): Defender {
  const defender = findDefender(state, vertex);
  if (defender === null) throw new IllegalStateError(`No defender stands on vertex ${vertex}`);
  return defender;
}

export function updateDefender(
  state: GameState,
  vertex: VertexId,
  update: (current: Defender) => Partial<Defender>,
): GameState {
  return updateCities(state, (cities) => ({
    defenders: cities.defenders.map((current) =>
      current.vertex === vertex ? { ...current, ...update(current) } : current,
    ),
  }));
}

export function countActiveStrength(state: Pick<GameState, 'cities'>, seat: SeatIndex): number {
  return requireCities(state)
    .defenders.filter((defender) => defender.seat === seat && defender.isActive)
    .reduce((total, defender) => total + DEFENDER_STRENGTH[defender.level], 0);
}

export function listCitiesOf(state: Pick<GameState, 'buildings'>, seat: SeatIndex): VertexId[] {
  return state.buildings
    .filter((building) => building.seat === seat && building.kind === 'city')
    .map((building) => building.vertex);
}

export function findCitiesDecision<TKind extends CitiesDecision['kind']>(
  state: Pick<GameState, 'pending'>,
  seat: SeatIndex,
  kind: TKind,
): CitiesDecisionOf<TKind> | undefined {
  return state.pending.find(
    (decision): decision is CitiesDecisionOf<TKind> =>
      decision.kind === kind && decision.seat === seat,
  );
}

export function requireCitiesDecision<TKind extends CitiesDecision['kind']>(
  state: Pick<GameState, 'pending'>,
  seat: SeatIndex,
  kind: TKind,
): CitiesDecisionOf<TKind> {
  const decision = findCitiesDecision(state, seat, kind);
  if (decision === undefined) throw new IllegalStateError(`Seat ${seat} has no ${kind} to decide`);
  return decision;
}

export function refuseCitiesDecision(
  state: Pick<GameState, 'pending' | 'phase'>,
  seat: SeatIndex,
  kind: CitiesDecision['kind'],
): Refusal | null {
  if (state.phase !== 'awaiting-decisions') return 'wrong-phase';
  return findCitiesDecision(state, seat, kind) === undefined ? 'nothing-to-decide' : null;
}

export function dropCitiesDecision(
  state: GameState,
  seat: SeatIndex,
  kind: CitiesDecision['kind'],
): GameState {
  return {
    ...state,
    pending: state.pending.filter((decision) => decision.kind !== kind || decision.seat !== seat),
  };
}

export function forgetCheapTrades(state: GameState): GameState {
  return state.cities === null
    ? state
    : updateCities(state, (cities) => ({
        seats: cities.seats.map((current) => ({ ...current, cheapTradeCard: null })),
      }));
}
