import type { Refusal } from '../action.types';
import { type EdgeId, RESOURCES, type VertexId } from '../board/board.types';
import { requireAt, requireEdge, requireTile, requireVertex } from '../board/board-graph.core';
import { readTerrain } from '../board/coast.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState, SetupPlacement } from '../game-state.types';
import { moveCardsFromBank } from './build-cost.core';
import { requireSetup, updateSeat } from './game-access.core';
import { readCount } from './hand.core';
import { scheduleTurnTimer } from './deadline.core';
import { refuseRoadSpot, refuseSettlementSpot } from './placement.core';
import { decidePlay, type Play } from './play.core';
import { startRush } from '../rush/rush-clock.core';
import { startTurn } from './turn-flow.core';

// @FollowsBlueprint core-decision
export function listSnakeOrder(seatCount: number, firstSeat: SeatIndex): SeatIndex[] {
  const forward = Array.from(
    { length: seatCount },
    (_, offset) => (firstSeat + offset) % seatCount,
  );
  return [...forward, ...[...forward].reverse()];
}

export function selectSetupSeat(state: GameState): SeatIndex {
  const setup = requireSetup(state);
  return requireAt(setup.order, setup.step);
}

function refuseSetupStep(
  state: GameState,
  seat: SeatIndex,
  placement: SetupPlacement,
): Refusal | null {
  if (selectSetupSeat(state) !== seat) return 'not-your-turn';
  if (requireSetup(state).awaiting !== placement) return 'wrong-phase';
  return null;
}

function grantStartingResources(state: GameState, seat: SeatIndex, vertex: VertexId): GameState {
  const terrains = requireVertex(state.board, vertex).tiles.map((tile) =>
    readTerrain(requireTile(state.board, tile).face),
  );
  return RESOURCES.reduce((granted, resource) => {
    const wanted = terrains.filter((terrain) => terrain === resource).length;
    const given = Math.min(wanted, readCount(granted.bank, resource));
    return moveCardsFromBank(granted, seat, { [resource]: given });
  }, state);
}

export function prepareSetupSettlement(state: GameState, seat: SeatIndex, vertex: VertexId): Play {
  return decidePlay(
    refuseSetupStep(state, seat, 'settlement') ?? refuseSettlementSpot(state, vertex),
    () => {
      const setup = requireSetup(state);
      const placed: GameState = {
        ...updateSeat(state, seat, (current) => ({
          ...current,
          supply: { ...current.supply, settlements: current.supply.settlements - 1 },
        })),
        buildings: [...state.buildings, { vertex, seat, kind: 'settlement' }],
        setup: { ...setup, awaiting: 'road', lastBuilding: vertex },
      };
      return setup.step < state.seats.length
        ? placed
        : grantStartingResources(placed, seat, vertex);
    },
  );
}

function refuseSetupRoadSpot(state: GameState, edge: EdgeId): Refusal | null {
  const spotRefusal = refuseRoadSpot(state, edge);
  if (spotRefusal !== null) return spotRefusal;
  const lastBuilding = requireSetup(state).lastBuilding;
  return requireEdge(state.board, edge).vertices.some((end) => end === lastBuilding)
    ? null
    : 'not-connected-to-network';
}

export function prepareSetupRoad(state: GameState, seat: SeatIndex, edge: EdgeId): Play {
  return decidePlay(
    refuseSetupStep(state, seat, 'road') ?? refuseSetupRoadSpot(state, edge),
    (context) => {
      const setup = requireSetup(state);
      const step = setup.step + 1;
      const placed: GameState = {
        ...updateSeat(state, seat, (current) => ({
          ...current,
          supply: { ...current.supply, roads: current.supply.roads - 1 },
        })),
        roads: [...state.roads, { edge, seat }],
        setup: { ...setup, step, awaiting: 'settlement', lastBuilding: null },
      };
      if (step === setup.order.length) {
        const done: GameState = { ...placed, setup: null };
        const firstSeat = requireAt(setup.order, 0);
        return state.settings.mode === 'rush'
          ? startRush(done, firstSeat, context.at)
          : startTurn(done, firstSeat, 1, context.at);
      }
      return scheduleTurnTimer(placed, requireAt(setup.order, step), context.at);
    },
  );
}
