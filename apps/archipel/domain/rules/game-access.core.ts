import type { Refusal } from '../action.types';
import type { EdgeId, VertexId } from '../board/board.types';
import type { SeatIndex } from '../game-settings.types';
import type {
  BuildWindowState,
  Building,
  GameState,
  Phase,
  Road,
  SeatState,
  SetupState,
  TurnState,
} from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';

export const EMPTY_TURN_FLAGS: SeatState['thisTurn'] = {
  hasPlayedDevelopmentCard: false,
  developmentCardsBought: {},
  hasMovedShip: false,
  shipsPlaced: [],
};

export function requireSeat(state: Pick<GameState, 'seats'>, seat: SeatIndex): SeatState {
  const found = state.seats[seat];
  if (found === undefined) throw new IllegalStateError(`No seat ${seat} at this table`);
  return found;
}

export function requireTurn(state: Pick<GameState, 'turn'>): TurnState {
  if (state.turn === null) throw new IllegalStateError('No turn is running');
  return state.turn;
}

export function requireBuildWindow(state: Pick<GameState, 'turn'>): BuildWindowState {
  const window = requireTurn(state).buildWindow;
  if (window === null) throw new IllegalStateError('No build window is open');
  return window;
}

export function requireSetup(state: Pick<GameState, 'setup'>): SetupState {
  if (state.setup === null) throw new IllegalStateError('No setup is running');
  return state.setup;
}

export function isSeatAtTable(state: Pick<GameState, 'seats'>, seat: SeatIndex): boolean {
  return Number.isInteger(seat) && seat >= 0 && seat < state.seats.length;
}

// @FollowsBlueprint core-decision
export function updateSeat(
  state: GameState,
  seat: SeatIndex,
  update: (current: SeatState) => SeatState,
): GameState {
  return {
    ...state,
    seats: state.seats.map((current) => (current.seat === seat ? update(current) : current)),
  };
}

export function findBuilding(
  state: Pick<GameState, 'buildings'>,
  vertex: VertexId,
): Building | null {
  return state.buildings.find((building) => building.vertex === vertex) ?? null;
}

export function findRoad(state: Pick<GameState, 'roads'>, edge: EdgeId): Road | null {
  return state.roads.find((road) => road.edge === edge) ?? null;
}

export function nextSeatAfter(state: Pick<GameState, 'seats'>, seat: SeatIndex): SeatIndex {
  return (seat + 1) % state.seats.length;
}

export function listSeatsAfter(state: Pick<GameState, 'seats'>, seat: SeatIndex): SeatIndex[] {
  return state.seats.map((_, offset) => (seat + offset) % state.seats.length).slice(1);
}

export function refuseTurnAction(
  state: GameState,
  seat: SeatIndex,
  phases: readonly Phase[],
): Refusal | null {
  if (!phases.includes(state.phase)) return 'wrong-phase';
  if (requireTurn(state).seat !== seat) return 'not-your-turn';
  return null;
}

export function refuseBuildingTurn(state: GameState, seat: SeatIndex): Refusal | null {
  if (state.phase !== 'build-window') return refuseTurnAction(state, seat, ['main']);
  return requireBuildWindow(state).remaining.includes(seat) ? null : 'not-your-turn';
}
