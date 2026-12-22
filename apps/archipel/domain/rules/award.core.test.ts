import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import {
  LARGEST_ARMY_MINIMUM,
  LONGEST_ROAD_MINIMUM,
  measureLongestRoad,
  settleLargestArmy,
  settleLongestRoad,
} from './award.core';
import {
  changeSeat,
  listPathEdges,
  makeLobby,
  withBuilding,
  withRoads,
} from './game-fixture.test-utils';

const SIX_ROAD_PATH = [0, 1, 2, 14, 19, 29, 30];
const FIVE_ROAD_PATH = [10, 11, 12, 20, 24, 33];

function withPath(state: GameState, seat: number, path: readonly number[]): GameState {
  return withRoads(state, seat, listPathEdges(state, path));
}

// @FollowsBlueprint test-pure-unit
describe('measureLongestRoad', () => {
  it('counts the roads of one unbroken path', () => {
    expect(measureLongestRoad(withPath(makeLobby(), 0, SIX_ROAD_PATH), 0)).toBe(6);
    expect(measureLongestRoad(makeLobby(), 0)).toBe(0);
  });

  it('takes the longest branch of a fork, never both', () => {
    const forked = withPath(withPath(makeLobby(), 0, [0, 1, 2, 14]), 0, [1, 8]);
    expect(measureLongestRoad(forked, 0)).toBe(3);
  });

  it('walks round a loop once and counts every road of it', () => {
    const loop = withPath(makeLobby(), 0, [0, 1, 8, 7, 6, 9, 0]);
    expect(measureLongestRoad(loop, 0)).toBe(6);
  });

  it('is cut by an opponent settlement but not by the seat own one', () => {
    const path = withPath(makeLobby(), 0, SIX_ROAD_PATH);
    expect(measureLongestRoad(withBuilding(path, 0, 14), 0)).toBe(6);
    expect(measureLongestRoad(withBuilding(path, 1, 14), 0)).toBe(3);
  });

  it('counts every road between two opponent settlements that stand at its ends', () => {
    const path = withPath(makeLobby(), 0, SIX_ROAD_PATH);
    expect(measureLongestRoad(withBuilding(withBuilding(path, 1, 0), 1, 30), 0)).toBe(6);
  });
});

describe('settleLongestRoad', () => {
  it(`goes to the first seat with ${LONGEST_ROAD_MINIMUM} roads`, () => {
    const short = withPath(makeLobby(), 1, [10, 11, 12, 20, 24]);
    expect(settleLongestRoad(short).awards.longestRoad).toBeNull();
    expect(settleLongestRoad(withPath(makeLobby(), 1, FIVE_ROAD_PATH)).awards.longestRoad).toBe(1);
  });

  it('stays with its holder on a tie and passes on a longer road', () => {
    const tied = {
      ...withPath(withPath(makeLobby(), 0, FIVE_ROAD_PATH), 1, [0, 1, 2, 14, 19, 29]),
      awards: { longestRoad: 0, largestArmy: null },
    };
    expect(settleLongestRoad(tied).awards.longestRoad).toBe(0);
    const longer = withPath(tied, 1, [29, 30]);
    expect(settleLongestRoad(longer).awards.longestRoad).toBe(1);
  });

  it('when cut, goes to a unique leader or to nobody', () => {
    const holder = {
      ...withPath(makeLobby(), 0, SIX_ROAD_PATH),
      awards: { longestRoad: 0, largestArmy: null },
    };
    const cut = withBuilding(holder, 2, 14);
    expect(settleLongestRoad(cut).awards.longestRoad).toBeNull();
    const challenger = withPath(cut, 1, FIVE_ROAD_PATH);
    expect(settleLongestRoad(challenger).awards.longestRoad).toBe(1);
    const tiedChallengers = withPath(challenger, 3, [53, 50, 44, 41, 32, 31, 21]);
    expect(settleLongestRoad(tiedChallengers).awards.longestRoad).toBe(3);
    const twoLeaders = withPath(withPath(cut, 1, FIVE_ROAD_PATH), 3, [53, 50, 44, 41, 32, 31]);
    expect(settleLongestRoad(twoLeaders).awards.longestRoad).toBeNull();
  });
});

describe('settleLargestArmy', () => {
  it(`goes to the first seat with ${LARGEST_ARMY_MINIMUM} knights`, () => {
    const two = changeSeat(makeLobby(), 2, { playedKnights: 2 });
    expect(settleLargestArmy(two)).toBe(two);
    expect(settleLargestArmy(changeSeat(two, 2, { playedKnights: 3 })).awards.largestArmy).toBe(2);
  });

  it('passes only to a seat with strictly more knights than the holder', () => {
    const held = {
      ...changeSeat(makeLobby(), 0, { playedKnights: 3 }),
      awards: { longestRoad: null, largestArmy: 0 },
    };
    const tied = changeSeat(held, 1, { playedKnights: 3 });
    expect(settleLargestArmy(tied).awards.largestArmy).toBe(0);
    expect(settleLargestArmy(changeSeat(tied, 1, { playedKnights: 4 })).awards.largestArmy).toBe(1);
  });
});
