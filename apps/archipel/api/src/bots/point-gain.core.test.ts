import { describe, expect, it } from 'vitest';
import type { GameState } from '@domain/game-state.types';
import {
  listPathEdges,
  makeMainPhase,
  withBuilding,
  withRoads,
} from '@domain/rules/game-fixture.test-utils';
import { POINTS_PER_AWARD } from '@domain/rules/victory.core';
import { MAIN_ISLAND, isOnIsland, makeSeaMain } from '@domain/sea/sea-fixture.test-utils';
import { viewOf } from './bot-game.test-utils';
import { readPosition } from './bot-position.core';
import { addIslandPoints, addLongestRoadPoints } from './point-gain.core';

const OWN_PATH: readonly number[] = [30, 29, 19, 14, 2, 1];
const RIVAL_PATH: readonly number[] = [43, 44, 50, 51, 47, 42];

function withPathOf(state: GameState, seat: number, path: readonly number[]): GameState {
  return withRoads(state, seat, listPathEdges(state, path));
}

function countRoadPoints(state: GameState): number {
  const position = readPosition(viewOf(state, 0));
  return addLongestRoadPoints(viewOf(state, 0), position).victoryPoints - position.victoryPoints;
}

function countIslandPoints(state: GameState, corner: number): number {
  const position = readPosition(viewOf(state, 0));
  return addIslandPoints(viewOf(state, 0), position, corner).victoryPoints - position.victoryPoints;
}

// @FollowsBlueprint test-pure-unit
describe('addLongestRoadPoints', () => {
  it('counts the award from five roads on, longer than every rival road', () => {
    const table = makeMainPhase(0);
    expect(countRoadPoints(withPathOf(table, 0, OWN_PATH))).toBe(POINTS_PER_AWARD);
    expect(countRoadPoints(withPathOf(table, 0, OWN_PATH.slice(1)))).toBe(0);
    const rival = withPathOf(withPathOf(table, 0, OWN_PATH), 1, RIVAL_PATH);
    expect(countRoadPoints(rival)).toBe(0);
  });

  it('counts nothing for the award it already holds', () => {
    const table = withPathOf(makeMainPhase(0), 0, OWN_PATH);
    expect(countRoadPoints({ ...table, awards: { ...table.awards, longestRoad: 0 } })).toBe(0);
  });
});

describe('addIslandPoints', () => {
  it('counts the point of the first settlement on another island', () => {
    const sea = makeSeaMain(0);
    const cornersOf = (isMain: boolean) =>
      sea.board.vertices
        .map((vertex) => vertex.id)
        .filter((corner) => isOnIsland(sea, corner, MAIN_ISLAND) === isMain);
    const [home = 0, second = 0] = cornersOf(true);
    const [far = 0] = cornersOf(false);
    const settled = withBuilding(sea, 0, home);
    expect(countIslandPoints(settled, second)).toBe(0);
    expect(countIslandPoints(withBuilding(settled, 1, far), second)).toBe(0);
    expect(countIslandPoints(settled, far)).toBe(1);
    expect(countIslandPoints(withBuilding(sea, 1, home), second)).toBe(1);
    expect(countIslandPoints(makeMainPhase(0), 30)).toBe(0);
  });
});
