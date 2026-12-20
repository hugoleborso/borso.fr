import type { Action, RevealedTile } from '../action.types';
import {
  RESOURCES,
  type Terrain,
  type TileFace,
  type TileId,
  type VertexId,
} from '../board/board.types';
import { requireEdge, requireTile, requireVertex } from '../board/board-graph.core';
import type { MapSize } from '../board/map-recipe.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';
import { moveCardsFromBank } from '../rules/build-cost.core';
import { changeCount, readCount } from '../rules/hand.core';
import { type PlayContext, requireOutcome } from '../rules/play.core';
import { requireSea, updateSea } from './sea-access.core';
import type { HiddenTilePool, SeaState } from './sea.types';

export const HIDDEN_TILE_POOLS: Readonly<Record<MapSize, HiddenTilePool>> = {
  base: {
    terrains: { sea: 2, wood: 1, brick: 1, wool: 1, gold: 1 },
    // eslint-disable-next-line no-magic-numbers -- the dice totals the hidden tiles of the base map carry, content of the game
    numberTokens: [4, 5, 9, 10],
  },
  large: {
    terrains: { sea: 3, wood: 1, brick: 1, wheat: 1, ore: 1, gold: 1 },
    // eslint-disable-next-line no-magic-numbers -- the dice totals the hidden tiles of the large map carry, content of the game
    numberTokens: [3, 4, 5, 9, 10],
  },
};

export const CARDS_PAID_ON_REVEAL = 1;

const PRODUCING_TERRAINS: ReadonlySet<Terrain> = new Set<Terrain>([...RESOURCES, 'gold']);

// @FollowsBlueprint core-decision
export function createSeaState(size: MapSize): SeaState {
  return { ships: [], pirate: null, hiddenTiles: HIDDEN_TILE_POOLS[size], islandBonuses: [] };
}

function listReachedVertices(state: GameState, action: Action): readonly VertexId[] {
  switch (action.type) {
    case 'place-settlement':
      return [action.vertex];
    case 'place-road':
    case 'place-ship':
      return requireEdge(state.board, action.edge).vertices;
    case 'move-ship':
      return requireEdge(state.board, action.to).vertices;
    default:
      return [];
  }
}

export function listTilesToReveal(state: GameState, action: Action): TileId[] {
  const reached = listReachedVertices(state, action).flatMap(
    (vertex) => requireVertex(state.board, vertex).tiles,
  );
  return [...new Set(reached)]
    .filter((tile) => requireTile(state.board, tile).face.kind === 'hidden')
    .toSorted((left, right) => left - right);
}

function isDrawableFrom(pool: HiddenTilePool, reveal: RevealedTile): boolean {
  if (readCount(pool.terrains, reveal.terrain) === 0) return false;
  if (!PRODUCING_TERRAINS.has(reveal.terrain)) return reveal.numberToken === null;
  return pool.numberTokens.some((token) => token === reveal.numberToken);
}

function takeFromPool(pool: HiddenTilePool, reveal: RevealedTile): HiddenTilePool {
  const tokenIndex = pool.numberTokens.findIndex((token) => token === reveal.numberToken);
  return {
    terrains: changeCount(pool.terrains, reveal.terrain, -1),
    numberTokens: pool.numberTokens.filter((_, index) => index !== tokenIndex),
  };
}

function payRevealer(state: GameState, seat: SeatIndex, terrain: Terrain): GameState {
  const resource = RESOURCES.find((candidate) => candidate === terrain);
  // Stryker disable next-line ConditionalExpression: equivalent mutant, the bank holds no card of a terrain that is not a resource, so the count check below refuses it the same way.
  if (resource === undefined) return state;
  if (readCount(state.bank, resource) < CARDS_PAID_ON_REVEAL) return state;
  return moveCardsFromBank(state, seat, { [resource]: CARDS_PAID_ON_REVEAL });
}

function revealTile(
  state: GameState,
  seat: SeatIndex,
  reveal: RevealedTile,
  revision: number,
): GameState {
  if (!isDrawableFrom(requireSea(state).hiddenTiles, reveal)) {
    throw new IllegalStateError(`Record ${revision} reveals a tile the hidden pool cannot hold`);
  }
  const face: TileFace = {
    kind: 'revealed',
    terrain: reveal.terrain,
    numberToken: reveal.numberToken,
  };
  const revealed: GameState = {
    ...updateSea(state, (sea) => ({ ...sea, hiddenTiles: takeFromPool(sea.hiddenTiles, reveal) })),
    board: {
      ...state.board,
      tiles: state.board.tiles.map((tile) => (tile.id === reveal.tile ? { ...tile, face } : tile)),
    },
  };
  return payRevealer(revealed, seat, reveal.terrain);
}

export function revealTiles(
  state: GameState,
  seat: SeatIndex,
  tiles: readonly TileId[],
  context: PlayContext,
): GameState {
  if (tiles.length === 0) return state;
  const drawn = requireOutcome(context, 'revealedTiles');
  return tiles.reduce((revealed, tile) => {
    const reveal = drawn.find((entry) => entry.tile === tile);
    if (reveal === undefined) {
      throw new IllegalStateError(`Record ${context.revision} lacks the face of tile ${tile}`);
    }
    return revealTile(revealed, seat, reveal, context.revision);
  }, state);
}
