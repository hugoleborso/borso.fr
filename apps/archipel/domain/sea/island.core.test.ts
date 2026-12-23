import { describe, expect, it } from 'vitest';
import { requireVertex } from '../board/board-graph.core';
import { withBuilding } from '../rules/game-fixture.test-utils';
import { awardIslandBonus, findIslandOfVertex } from './island.core';
import { requireSea } from './sea-access.core';
import {
  isLandVertex,
  listVerticesOfTile,
  MAIN_ISLAND,
  makeSeaMain,
  withSea,
} from './sea-fixture.test-utils';

const STATE = makeSeaMain();
const OUTER_ISLAND = 26;
const LAST_MAIN_TILE = 47;
const SEA_VERTEX = STATE.board.vertices.find((vertex) => !isLandVertex(STATE, vertex.id))?.id ?? 0;
const MAIN_FAR_CORNER = listVerticesOfTile(STATE, LAST_MAIN_TILE).at(-1) ?? 0;
const MAIN_OTHER_CORNER = listVerticesOfTile(STATE, MAIN_ISLAND)[0] ?? 0;
const OUTER_CORNER = listVerticesOfTile(STATE, OUTER_ISLAND)[0] ?? 0;

// @FollowsBlueprint test-pure-unit
describe('findIslandOfVertex', () => {
  it('names an island by its lowest land tile, across every step of the island', () => {
    expect(findIslandOfVertex(STATE.board, MAIN_FAR_CORNER)).toBe(MAIN_ISLAND);
    expect(findIslandOfVertex(STATE.board, OUTER_CORNER)).toBe(OUTER_ISLAND);
  });

  it('names no island for a corner with only sea or hidden tiles around it', () => {
    expect(requireVertex(STATE.board, SEA_VERTEX).tiles.length).toBeGreaterThan(0);
    expect(findIslandOfVertex(STATE.board, SEA_VERTEX)).toBeNull();
  });
});

describe('awardIslandBonus', () => {
  const placed = withBuilding(STATE, 1, OUTER_CORNER);

  it('gives the seat a bonus for its first settlement on an island', () => {
    const rewarded = awardIslandBonus(STATE, placed, 1, OUTER_CORNER);
    expect(requireSea(rewarded).islandBonuses).toEqual([{ seat: 1, island: OUTER_ISLAND }]);
    expect(rewarded.buildings).toEqual(placed.buildings);
  });

  it('gives nothing on an island where the seat already builds, nor off land', () => {
    const settled = withBuilding(STATE, 1, MAIN_OTHER_CORNER);
    const second = withBuilding(settled, 1, MAIN_FAR_CORNER);
    expect(awardIslandBonus(settled, second, 1, MAIN_FAR_CORNER)).toBe(second);
    const elsewhere = withBuilding(STATE, 2, MAIN_OTHER_CORNER);
    expect(
      requireSea(awardIslandBonus(elsewhere, elsewhere, 1, MAIN_FAR_CORNER)).islandBonuses,
    ).toEqual([{ seat: 1, island: MAIN_ISLAND }]);
    expect(awardIslandBonus(STATE, STATE, 1, SEA_VERTEX)).toBe(STATE);
  });

  it('keeps the bonuses already given', () => {
    const before = withSea(STATE, { islandBonuses: [{ seat: 0, island: MAIN_ISLAND }] });
    const rewarded = awardIslandBonus(before, before, 1, OUTER_CORNER);
    expect(requireSea(rewarded).islandBonuses).toHaveLength(2);
  });
});
