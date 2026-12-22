import type { Refusal } from '../action.types';
import { type HandCardCounts, RESOURCES, type Resource, type TileId } from '../board/board.types';
import { requireVertex } from '../board/board-graph.core';
import { readNumberToken, readTerrain } from '../board/coast.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { moveCardsFromBank } from '../rules/build-cost.core';
import { countCards, hasCards, hasOnlyResources, isCountableHand } from '../rules/hand.core';
import { decidePlay, type Play } from '../rules/play.core';
import type { SeaDecision } from './sea.types';

const GOLD_PER_SETTLEMENT = 1;
const GOLD_PER_CITY = 2;

function listRolledGoldTiles(state: GameState, total: number): TileId[] {
  return state.board.tiles
    .filter(
      (tile) =>
        tile.id !== state.blocker &&
        readTerrain(tile.face) === 'gold' &&
        readNumberToken(tile.face) === total,
    )
    .map((tile) => tile.id);
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function startGoldChoices(state: GameState, total: number): GameState {
  const tiles = listRolledGoldTiles(state, total);
  const decisions = state.seats
    .map((current): SeaDecision => {
      const count = state.buildings
        .filter((building) => building.seat === current.seat)
        .reduce((sum, building) => {
          const touching = requireVertex(state.board, building.vertex).tiles.filter((tile) =>
            tiles.includes(tile),
          ).length;
          return sum + touching * (building.kind === 'city' ? GOLD_PER_CITY : GOLD_PER_SETTLEMENT);
        }, 0);
      return { kind: 'choose-gold', seat: current.seat, count };
    })
    .filter((decision) => decision.count > 0);
  if (decisions.length === 0) return state;
  return { ...state, phase: 'awaiting-decisions', pending: decisions };
}

function countBankResources(bank: HandCardCounts): number {
  return countCards(Object.fromEntries(RESOURCES.map((resource) => [resource, bank[resource]])));
}

export function countGoldToChoose(state: GameState, decision: SeaDecision): number {
  return Math.min(decision.count, countBankResources(state.bank));
}

function refuseChooseGold(
  state: GameState,
  seat: SeatIndex,
  resources: Readonly<Partial<Record<Resource, number>>>,
): Refusal | null {
  if (state.phase !== 'awaiting-decisions') return 'wrong-phase';
  const decision = state.pending.find(
    (pending) => pending.kind === 'choose-gold' && pending.seat === seat,
  );
  if (decision?.kind !== 'choose-gold') return 'nothing-to-decide';
  const isExact =
    isCountableHand(resources) &&
    hasOnlyResources(resources) &&
    countCards(resources) === countGoldToChoose(state, decision);
  if (!isExact) return 'invalid-choice';
  return hasCards(state.bank, resources) ? null : 'bank-empty';
}

export function prepareChooseGold(
  state: GameState,
  seat: SeatIndex,
  resources: Readonly<Partial<Record<Resource, number>>>,
): Play {
  return decidePlay(refuseChooseGold(state, seat, resources), () => {
    const given = moveCardsFromBank(state, seat, resources);
    const pending = state.pending.filter((decision) => decision.seat !== seat);
    return { ...given, pending, phase: pending.length === 0 ? 'main' : state.phase };
  });
}
