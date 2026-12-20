import type { Resource, TileId, VertexId } from '../board/board.types';
import { requireVertex } from '../board/board-graph.core';
import { readNumberToken, readTerrain } from '../board/coast.core';
import { countProducedCards, readProducingTerrain } from '../cities/city-yield.core';
import type { GameState } from '../game-state.types';
import { moveCardsFromBank } from './build-cost.core';
import { HAND_CARDS, readCount } from './hand.core';

function listRolledTiles(state: GameState, total: number, resource: Resource): TileId[] {
  return state.board.tiles
    .filter(
      (tile) =>
        tile.id !== state.blocker &&
        readNumberToken(tile.face) === total &&
        readTerrain(tile.face) === resource,
    )
    .map((tile) => tile.id);
}

function countTouchingTiles(state: GameState, vertex: VertexId, tiles: readonly TileId[]): number {
  return requireVertex(state.board, vertex).tiles.filter((tile) => tiles.includes(tile)).length;
}

// @FollowsBlueprint core-decision
export function produceResources(state: GameState, total: number): GameState {
  return HAND_CARDS.reduce((produced, card) => {
    const tiles = listRolledTiles(state, total, readProducingTerrain(card));
    const grants = state.buildings
      .map((building) => ({
        seat: building.seat,
        count:
          countTouchingTiles(state, building.vertex, tiles) *
          countProducedCards(state, building.kind, card),
      }))
      .filter((grant) => grant.count > 0);
    const demanded = grants.reduce((sum, grant) => sum + grant.count, 0);
    const available = readCount(state.bank, card);
    if (demanded <= available) {
      return grants.reduce(
        (given, grant) => moveCardsFromBank(given, grant.seat, { [card]: grant.count }),
        produced,
      );
    }
    const seats = new Set(grants.map((grant) => grant.seat));
    return [...seats]
      .filter(() => seats.size === 1)
      .reduce((given, seat) => moveCardsFromBank(given, seat, { [card]: available }), produced);
  }, state);
}
