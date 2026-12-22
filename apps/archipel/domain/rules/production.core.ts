import type { HandCard, HandCardCounts, Resource, TileId, VertexId } from '../board/board.types';
import { requireVertex } from '../board/board-graph.core';
import { readNumberToken, readTerrain } from '../board/coast.core';
import { countProducedCards, readProducingTerrain } from '../cities/city-yield.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { moveCardsFromBank } from './build-cost.core';
import { HAND_CARDS, readCount } from './hand.core';

export type HarvestSource = Pick<GameState, 'board' | 'blocker' | 'buildings' | 'bank'> & {
  readonly cities: object | null;
};

export interface SeatHarvest {
  readonly seat: SeatIndex;
  readonly cards: HandCardCounts;
}

interface CardGrant {
  readonly seat: SeatIndex;
  readonly card: HandCard;
  readonly count: number;
}

function listRolledTiles(source: HarvestSource, total: number, resource: Resource): TileId[] {
  return source.board.tiles
    .filter(
      (tile) =>
        tile.id !== source.blocker &&
        readNumberToken(tile.face) === total &&
        readTerrain(tile.face) === resource,
    )
    .map((tile) => tile.id);
}

function countTouchingTiles(
  source: HarvestSource,
  vertex: VertexId,
  tiles: readonly TileId[],
): number {
  return requireVertex(source.board, vertex).tiles.filter((tile) => tiles.includes(tile)).length;
}

function listCardGrants(source: HarvestSource, total: number, card: HandCard): CardGrant[] {
  const tiles = listRolledTiles(source, total, readProducingTerrain(card));
  const grants = source.buildings
    .map((building) => ({
      seat: building.seat,
      card,
      count:
        countTouchingTiles(source, building.vertex, tiles) *
        countProducedCards(source, building.kind, card),
    }))
    .filter((grant) => grant.count > 0);
  const demanded = grants.reduce((sum, grant) => sum + grant.count, 0);
  const available = readCount(source.bank, card);
  if (demanded <= available) return grants;
  const seats = [...new Set(grants.map((grant) => grant.seat))];
  if (seats.length !== 1 || available === 0) return [];
  return seats.map((seat) => ({ seat, card, count: available }));
}

// @FollowsBlueprint core-decision
export function listHarvest(source: HarvestSource, total: number): SeatHarvest[] {
  const grants = HAND_CARDS.flatMap((card) => listCardGrants(source, total, card));
  const seats = [...new Set(grants.map((grant) => grant.seat))].toSorted(
    (left, right) => left - right,
  );
  return seats.map((seat) => ({
    seat,
    cards: grants
      .filter((grant) => grant.seat === seat)
      .reduce<HandCardCounts>(
        (cards, grant) => ({ ...cards, [grant.card]: readCount(cards, grant.card) + grant.count }),
        {},
      ),
  }));
}

export function produceResources(state: GameState, total: number): GameState {
  return listHarvest(state, total).reduce(
    (given, harvest) => moveCardsFromBank(given, harvest.seat, harvest.cards),
    state,
  );
}
