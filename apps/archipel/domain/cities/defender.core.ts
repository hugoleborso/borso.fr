import type { Refusal } from '../action.types';
import type { HandCardCounts, VertexId } from '../board/board.types';
import { requireAt, requireTile } from '../board/board-graph.core';
import { isLandTile } from '../board/coast.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { settleLongestRoad } from '../rules/award.core';
import { moveCardsToBank } from '../rules/build-cost.core';
import { findBuilding, refuseBuildingTurn, requireSeat } from '../rules/game-access.core';
import { hasCards } from '../rules/hand.core';
import { isVertexOnNetwork } from '../rules/placement.core';
import { decidePlay, type Play } from '../rules/play.core';
import { findDefender, requireCities, updateCities, updateDefender } from './cities-access.core';
import { DEFENDER_LEVELS, type Defender, type DefenderLevel } from './cities.types';
import { readImprovement } from './improvement.core';

export const DEFENDER_COSTS = {
  build: { wool: 1, ore: 1 },
  activate: { wheat: 1 },
  promote: { wool: 1, ore: 1 },
} as const satisfies Readonly<Record<string, HandCardCounts>>;

export const DEFENDERS_PER_LEVEL = 2;
export const MIGHTY_POLITICS_LEVEL = 3;

export function countDefenders(state: GameState, seat: SeatIndex, level: DefenderLevel): number {
  return requireCities(state).defenders.filter(
    (defender) => defender.seat === seat && defender.level === level,
  ).length;
}

function refuseCost(state: GameState, seat: SeatIndex, cost: HandCardCounts): Refusal | null {
  return hasCards(requireSeat(state, seat).hand, cost) ? null : 'insufficient-resources';
}

export function refuseFreeSpot(
  state: GameState,
  seat: SeatIndex,
  vertex: VertexId,
): Refusal | null {
  const spot = state.board.vertices[vertex];
  const isOnLand = spot?.tiles.some((tile) => isLandTile(requireTile(state.board, tile)));
  if (isOnLand !== true) return 'spot-not-legal';
  if (findBuilding(state, vertex) !== null || findDefender(state, vertex) !== null) {
    return 'spot-taken';
  }
  return isVertexOnNetwork(state, seat, vertex) ? null : 'not-connected-to-network';
}

export function findOwnDefender(
  state: GameState,
  seat: SeatIndex,
  vertex: VertexId,
): Defender | null {
  const defender = findDefender(state, vertex);
  return defender?.seat === seat ? defender : null;
}

function refuseBuildDefender(state: GameState, seat: SeatIndex, vertex: VertexId): Refusal | null {
  const spotRefusal = refuseFreeSpot(state, seat, vertex);
  if (spotRefusal !== null) return spotRefusal;
  if (countDefenders(state, seat, 'basic') === DEFENDERS_PER_LEVEL) return 'no-pieces-left';
  return refuseCost(state, seat, DEFENDER_COSTS.build);
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareBuildDefender(state: GameState, seat: SeatIndex, vertex: VertexId): Play {
  return decidePlay(
    refuseBuildingTurn(state, seat) ?? refuseBuildDefender(state, seat, vertex),
    () =>
      settleLongestRoad(
        updateCities(moveCardsToBank(state, seat, DEFENDER_COSTS.build), (cities) => ({
          defenders: [
            ...cities.defenders,
            { vertex, seat, level: 'basic', isActive: false, hasActedThisTurn: false },
          ],
        })),
      ),
  );
}

function refuseActivate(state: GameState, seat: SeatIndex, vertex: VertexId): Refusal | null {
  const defender = findOwnDefender(state, seat, vertex);
  if (defender === null) return 'not-your-piece';
  if (defender.isActive) return 'invalid-choice';
  return refuseCost(state, seat, DEFENDER_COSTS.activate);
}

export function prepareActivateDefender(state: GameState, seat: SeatIndex, vertex: VertexId): Play {
  return decidePlay(refuseBuildingTurn(state, seat) ?? refuseActivate(state, seat, vertex), () =>
    updateDefender(moveCardsToBank(state, seat, DEFENDER_COSTS.activate), vertex, () => ({
      isActive: true,
    })),
  );
}

function readNextLevel(level: DefenderLevel): DefenderLevel {
  return requireAt(DEFENDER_LEVELS, DEFENDER_LEVELS.indexOf(level) + 1);
}

export function refusePromote(
  state: GameState,
  seat: SeatIndex,
  vertex: VertexId,
  cost: HandCardCounts = DEFENDER_COSTS.promote,
): Refusal | null {
  const defender = findOwnDefender(state, seat, vertex);
  if (defender === null) return 'not-your-piece';
  if (defender.level === 'mighty') return 'defender-level-maxed';
  const next = readNextLevel(defender.level);
  if (next === 'mighty' && readImprovement(state, seat, 'politics') < MIGHTY_POLITICS_LEVEL) {
    return 'defender-not-allowed';
  }
  if (countDefenders(state, seat, next) === DEFENDERS_PER_LEVEL) return 'no-pieces-left';
  return refuseCost(state, seat, cost);
}

export function promote(state: GameState, vertex: VertexId): GameState {
  return updateDefender(state, vertex, (current) => ({ level: readNextLevel(current.level) }));
}

export function preparePromoteDefender(state: GameState, seat: SeatIndex, vertex: VertexId): Play {
  return decidePlay(refuseBuildingTurn(state, seat) ?? refusePromote(state, seat, vertex), () =>
    promote(moveCardsToBank(state, seat, DEFENDER_COSTS.promote), vertex),
  );
}
