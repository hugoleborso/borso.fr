import type { Refusal } from '../action.types';
import type { VertexId } from '../board/board.types';
import { listBlockersBeside } from '../combinations/sea-with-cities.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { settleLongestRoad } from '../rules/award.core';
import { startBlockerMove } from '../rules/blocker.core';
import { refuseTurnAction } from '../rules/game-access.core';
import { isVertexOnNetwork } from '../rules/placement.core';
import { decidePlay, type Play } from '../rules/play.core';
import {
  DEFENDER_STRENGTH,
  dropCitiesDecision,
  findDefender,
  refuseCitiesDecision,
  requireCitiesDecision,
  requireDefender,
  updateCities,
  updateDefender,
} from './cities-access.core';
import { findOwnDefender, refuseFreeSpot } from './defender.core';

function refuseReadyDefender(state: GameState, seat: SeatIndex, vertex: VertexId): Refusal | null {
  const defender = findOwnDefender(state, seat, vertex);
  if (defender === null) return 'not-your-piece';
  if (!defender.isActive) return 'defender-inactive';
  return defender.hasActedThisTurn ? 'defender-already-acted' : null;
}

function refuseDefenderTurn(state: GameState, seat: SeatIndex, vertex: VertexId): Refusal | null {
  return refuseTurnAction(state, seat, ['main']) ?? refuseReadyDefender(state, seat, vertex);
}

function spendDefender(state: GameState, origin: VertexId, destination: VertexId): GameState {
  return updateDefender(state, origin, () => ({
    vertex: destination,
    isActive: false,
    hasActedThisTurn: true,
  }));
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareMoveDefender(
  state: GameState,
  seat: SeatIndex,
  origin: VertexId,
  destination: VertexId,
): Play {
  return decidePlay(
    refuseDefenderTurn(state, seat, origin) ?? refuseFreeSpot(state, seat, destination),
    () => settleLongestRoad(spendDefender(state, origin, destination)),
  );
}

function refuseDisplace(
  state: GameState,
  seat: SeatIndex,
  origin: VertexId,
  destination: VertexId,
): Refusal | null {
  const mover = requireDefender(state, origin);
  const target = findDefender(state, destination);
  if (target === null || target.seat === seat) return 'invalid-choice';
  if (DEFENDER_STRENGTH[target.level] >= DEFENDER_STRENGTH[mover.level]) return 'invalid-choice';
  return isVertexOnNetwork(state, seat, destination) ? null : 'not-connected-to-network';
}

export function prepareDisplaceDefender(
  state: GameState,
  seat: SeatIndex,
  origin: VertexId,
  destination: VertexId,
): Play {
  return decidePlay(
    refuseDefenderTurn(state, seat, origin) ?? refuseDisplace(state, seat, origin, destination),
    () => {
      const target = requireDefender(state, destination);
      const removed = updateCities(state, (cities) => ({
        defenders: cities.defenders.filter((defender) => defender.vertex !== destination),
      }));
      return {
        ...settleLongestRoad(spendDefender(removed, origin, destination)),
        phase: 'awaiting-decisions',
        pending: [
          { kind: 'relocate-defender', seat: target.seat, from: destination, level: target.level },
        ],
      };
    },
  );
}

function refuseRelocate(
  state: GameState,
  seat: SeatIndex,
  destination: VertexId | null,
): Refusal | null {
  const decisionRefusal = refuseCitiesDecision(state, seat, 'relocate-defender');
  if (decisionRefusal !== null || destination === null) return decisionRefusal;
  const { from } = requireCitiesDecision(state, seat, 'relocate-defender');
  if (destination === from) return 'spot-not-legal';
  return refuseFreeSpot(state, seat, destination);
}

export function prepareRelocateDefender(
  state: GameState,
  seat: SeatIndex,
  destination: VertexId | null,
): Play {
  return decidePlay(refuseRelocate(state, seat, destination), () => {
    const { level } = requireCitiesDecision(state, seat, 'relocate-defender');
    const resolved = dropCitiesDecision(state, seat, 'relocate-defender');
    const placed =
      destination === null
        ? resolved
        : settleLongestRoad(
            updateCities(resolved, (cities) => ({
              defenders: [
                ...cities.defenders,
                { vertex: destination, seat, level, isActive: false, hasActedThisTurn: false },
              ],
            })),
          );
    return { ...placed, phase: 'main' };
  });
}

function refuseChase(state: GameState, seat: SeatIndex, vertex: VertexId): Refusal | null {
  const turnRefusal = refuseDefenderTurn(state, seat, vertex);
  if (turnRefusal !== null) return turnRefusal;
  return listBlockersBeside(state, vertex).length > 0 ? null : 'spot-not-legal';
}

export function prepareChaseBlocker(state: GameState, seat: SeatIndex, vertex: VertexId): Play {
  return decidePlay(refuseChase(state, seat, vertex), () =>
    startBlockerMove(spendDefender(state, vertex, vertex), seat, listBlockersBeside(state, vertex)),
  );
}
