import { describe, expect, it } from 'vitest';
import {
  makeCitiesMain,
  makeDefender,
  withDefenders,
} from '@domain/cities/cities-fixture.test-utils';
import type { GameState } from '@domain/game-state.types';
import {
  listPathEdges,
  makeMainPhase,
  withBuilding,
  withRoads,
} from '@domain/rules/game-fixture.test-utils';
import { listSeaEdgesAt, makeSeaMain, withShips } from '@domain/sea/sea-fixture.test-utils';
import { viewOf } from './bot-game.test-utils';
import {
  findFewestLinksToLength,
  listLinkEdges,
  measureLinksToVertices,
  readNetwork,
} from './road-reach.core';

const LINE: readonly number[] = [30, 29, 19, 18, 8];
const MOST_LINKS = 4;

function withPath(state: GameState, seat: number, path: readonly number[]): GameState {
  return withRoads(state, seat, listPathEdges(state, path));
}

function countLinks(state: GameState, length: number, most = MOST_LINKS): number | null {
  return findFewestLinksToLength(readNetwork(viewOf(state, 0), 1), length, most);
}

function linksTo(state: GameState, vertex: number, most = MOST_LINKS): number | undefined {
  return measureLinksToVertices(readNetwork(viewOf(state, 0), 1), most).get(vertex);
}

// @FollowsBlueprint test-pure-unit
describe('listLinkEdges', () => {
  it('lists the roads and the ships of one seat', () => {
    const sea = makeSeaMain(0);
    const [road = 0, ship = 0] = listSeaEdgesAt(sea, 28);
    const table = withShips(withRoads(withRoads(sea, 1, [road]), 0, [0]), 1, [ship]);
    expect(listLinkEdges(viewOf(table, 0), 1)).toEqual([road, ship]);
  });
});

describe('findFewestLinksToLength', () => {
  it('counts the links a line still lacks, and none for a line long enough', () => {
    const table = withPath(makeMainPhase(0), 1, LINE);
    expect(countLinks(table, 4)).toBe(0);
    expect(countLinks(table, 5)).toBe(1);
    expect(countLinks(table, 7)).toBe(3);
    expect(countLinks(table, 7, 3)).toBe(3);
    expect(countLinks(table, 7, 2)).toBeNull();
  });

  it('joins two lines with the one link between them', () => {
    const table = withPath(withPath(makeMainPhase(0), 1, [30, 29, 19]), 1, [18, 8, 7]);
    expect(countLinks(table, 5)).toBe(1);
  });

  it('grows a line at both ends', () => {
    const line = withPath(makeMainPhase(0), 1, [29, 19, 18, 8]);
    const closed = withPath(withPath(line, 2, [25, 30, 38]), 2, [6, 7, 12]);
    expect(countLinks(closed, 5)).toBe(2);
  });

  it('never passes an edge a rival holds', () => {
    const line = withPath(makeMainPhase(0), 1, LINE);
    const closed = withPath(withPath(line, 2, [25, 30, 38]), 2, [1, 8, 7]);
    expect(countLinks(closed, 5)).toBe(2);
    expect(countLinks(closed, 5, 1)).toBeNull();
  });

  it('stops at a rival building and at a rival defender, never at its own', () => {
    const table = withPath(makeMainPhase(0), 1, LINE);
    expect(countLinks(withBuilding(table, 1, 19), 4)).toBe(0);
    expect(countLinks(withBuilding(table, 0, 19), 4)).toBe(2);
    const cities = withPath(makeCitiesMain(0), 1, LINE);
    expect(countLinks(withDefenders(cities, [makeDefender(1, 19)]), 4)).toBe(0);
    expect(countLinks(withDefenders(cities, [makeDefender(0, 19)]), 4)).toBe(2);
  });

  it('follows a line that ends on a rival building at both ends', () => {
    const table = withPath(makeMainPhase(0), 1, LINE);
    expect(countLinks(withBuilding(withBuilding(table, 0, 30), 0, 8), 4, 0)).toBe(0);
  });
});

describe('measureLinksToVertices', () => {
  it('counts the links from the roads and the buildings of the seat', () => {
    const table = withPath(withBuilding(makeMainPhase(0), 1, 52), 1, [30, 29, 19]);
    expect(linksTo(table, 19)).toBe(0);
    expect(linksTo(table, 52)).toBe(0);
    expect(linksTo(table, 53)).toBe(1);
    expect(linksTo(table, 18)).toBe(1);
    expect(linksTo(table, 8)).toBe(2);
    expect(linksTo(table, 8, 1)).toBeUndefined();
  });

  it('never passes a taken edge nor a rival building', () => {
    const table = withPath(makeMainPhase(0), 1, [30, 29, 19]);
    expect(linksTo(withPath(table, 2, [19, 18]), 18, 1)).toBeUndefined();
    const walled = withBuilding(table, 0, 18);
    expect(linksTo(walled, 18, 1)).toBe(1);
    expect(linksTo(walled, 8, 2)).toBeUndefined();
  });
});
