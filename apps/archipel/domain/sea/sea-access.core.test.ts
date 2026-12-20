import { describe, expect, it } from 'vitest';
import { requireTile } from '../board/board-graph.core';
import { isSeaTile } from '../board/coast.core';
import { IllegalStateError } from '../illegal-state.core';
import { makeMainPhase } from '../rules/game-fixture.test-utils';
import {
  countIslandBonusPoints,
  findShip,
  isBesidePirate,
  isSeaEdge,
  ISLAND_BONUS_POINTS,
  listShipEdges,
  requireSea,
  updateSea,
} from './sea-access.core';
import {
  listCoastalVertices,
  listSeaEdgesAt,
  MAIN_ISLAND,
  makeSeaMain,
  withSea,
  withShips,
} from './sea-fixture.test-utils';

const COAST = listCoastalVertices(makeSeaMain(), MAIN_ISLAND)[0] ?? 0;
const SEA_EDGE = listSeaEdgesAt(makeSeaMain(), COAST)[0] ?? 0;
const WOOL_TILE = 30;
const NEXT_WOOL_TILE = 31;
const FAR_SEA_TILE = 0;

// @FollowsBlueprint test-pure-unit
describe('requireSea', () => {
  it('throws in a game without the sea expansion and reads it otherwise', () => {
    expect(() => requireSea(makeMainPhase())).toThrow(IllegalStateError);
    expect(() => requireSea(makeMainPhase())).toThrow('The sea expansion is off in this game');
    expect(requireSea(makeSeaMain()).ships).toEqual([]);
    expect(updateSea(makeSeaMain(), (sea) => ({ ...sea, pirate: 3 })).sea?.pirate).toBe(3);
  });
});

describe('findShip and listShipEdges', () => {
  it('find nothing without the expansion or the ship, and the seat ships otherwise', () => {
    const state = withShips(withShips(makeSeaMain(), 1, [SEA_EDGE]), 2, [SEA_EDGE + 1]);
    expect(findShip(makeMainPhase(), SEA_EDGE)).toBeNull();
    expect(findShip(makeSeaMain(), SEA_EDGE)).toBeNull();
    expect(findShip(state, SEA_EDGE)).toEqual({ edge: SEA_EDGE, seat: 1 });
    expect(listShipEdges(makeMainPhase(), 1)).toEqual([]);
    expect(listShipEdges(state, 1)).toEqual([SEA_EDGE]);
  });
});

describe('countIslandBonusPoints', () => {
  it('counts the bonuses of the seat only, and none without the expansion', () => {
    const state = withSea(makeSeaMain(), {
      islandBonuses: [
        { seat: 1, island: 17 },
        { seat: 1, island: 26 },
        { seat: 2, island: 34 },
      ],
    });
    expect(countIslandBonusPoints(makeMainPhase(), 1)).toBe(0);
    expect(countIslandBonusPoints(state, 1)).toBe(2 * ISLAND_BONUS_POINTS);
    expect(ISLAND_BONUS_POINTS).toBe(1);
  });
});

describe('isSeaEdge', () => {
  it('is true beside a sea tile and false between two land tiles', () => {
    const state = makeSeaMain();
    const between = state.board.edges.find(
      (edge) => edge.tiles.includes(WOOL_TILE) && edge.tiles.includes(NEXT_WOOL_TILE),
    );
    expect(isSeaEdge(state.board, SEA_EDGE)).toBe(true);
    expect(isSeaEdge(state.board, between?.id ?? SEA_EDGE)).toBe(false);
  });
});

describe('isBesidePirate', () => {
  it('is false with the pirate off board or away, true on an edge of the pirate tile', () => {
    const state = makeSeaMain();
    const seaTile =
      state.board.edges[SEA_EDGE]?.tiles.find((tile) =>
        isSeaTile(requireTile(state.board, tile)),
      ) ?? 0;
    expect(isBesidePirate(state, SEA_EDGE)).toBe(false);
    expect(isBesidePirate(withSea(state, { pirate: seaTile }), SEA_EDGE)).toBe(true);
    expect(isBesidePirate(withSea(state, { pirate: FAR_SEA_TILE }), SEA_EDGE)).toBe(false);
  });
});
