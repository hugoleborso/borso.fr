import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import {
  act,
  changeSeat,
  getEdgeBetween,
  listPathEdges,
  makeMainPhase,
  refusalOf,
  withBuilding,
  withHand,
  withRoads,
} from './game-fixture.test-utils';

const HOME = 30;
const ROAD_END = 25;
const SETTLEMENT_COST = { wood: 1, brick: 1, wheat: 1, wool: 1 };

function withHomeAndRoad(state: GameState, seat = 0): GameState {
  return withRoads(
    withBuilding(state, seat, HOME),
    seat,
    listPathEdges(state, [HOME, ROAD_END, 15]),
  );
}

// @FollowsBlueprint test-pure-unit
describe('building a settlement', () => {
  it('pays, takes a piece from the supply and stands on the road network', () => {
    const built = act(
      withHand(withHomeAndRoad(makeMainPhase(0)), 0, { ...SETTLEMENT_COST, ore: 1 }),
      0,
      {
        type: 'place-settlement',
        vertex: 15,
      },
    );
    expect([
      built.buildings.at(-1),
      built.seats[0]?.hand,
      built.seats[0]?.supply.settlements,
      built.bank.wool,
    ]).toEqual([{ vertex: 15, seat: 0, kind: 'settlement' }, { ore: 1 }, 4, 20]);
  });

  it('refuses a corner off the network, without pieces or without the cards', () => {
    const ready = withHand(withHomeAndRoad(makeMainPhase(0)), 0, SETTLEMENT_COST);
    expect(refusalOf(ready, 0, { type: 'place-settlement', vertex: 12 })).toBe(
      'not-connected-to-network',
    );
    expect(refusalOf(ready, 0, { type: 'place-settlement', vertex: ROAD_END })).toBe(
      'distance-rule',
    );
    const emptySupply = changeSeat(ready, 0, {
      supply: { settlements: 0, cities: 4, roads: 15, ships: 0 },
    });
    expect(refusalOf(emptySupply, 0, { type: 'place-settlement', vertex: 15 })).toBe(
      'no-pieces-left',
    );
    expect(
      refusalOf(withHand(ready, 0, { wood: 1, brick: 1, wheat: 1 }), 0, {
        type: 'place-settlement',
        vertex: 15,
      }),
    ).toBe('insufficient-resources');
    expect(refusalOf(ready, 1, { type: 'place-settlement', vertex: 15 })).toBe('not-your-turn');
  });

  it('can cut an opponent road and take its award away', () => {
    const main = makeMainPhase(1);
    const holder = {
      ...withRoads(main, 0, listPathEdges(main, [0, 1, 2, 14, 19, 29])),
      awards: { longestRoad: 0, largestArmy: null },
    };
    const cutter = withHand(
      withRoads(withBuilding(holder, 1, 25), 1, listPathEdges(main, [25, 15, 14])),
      1,
      SETTLEMENT_COST,
    );
    const cut = act(cutter, 1, { type: 'place-settlement', vertex: 14 });
    expect(cut.awards.longestRoad).toBeNull();
  });
});

describe('building a road', () => {
  it('pays and extends the network', () => {
    const ready = withHand(withHomeAndRoad(makeMainPhase(0)), 0, { wood: 1, brick: 1 });
    const edge = getEdgeBetween(ready, 15, 14);
    const built = act(ready, 0, { type: 'place-road', edge });
    expect([built.roads.at(-1), built.seats[0]?.hand, built.seats[0]?.supply.roads]).toEqual([
      { edge, seat: 0 },
      {},
      14,
    ]);
  });

  it('costs nothing while free roads are left', () => {
    const ready = changeSeat(withHomeAndRoad(makeMainPhase(0)), 0, { freeRoads: 2 });
    const built = act(ready, 0, { type: 'place-road', edge: getEdgeBetween(ready, 15, 14) });
    expect([built.seats[0]?.freeRoads, built.seats[0]?.hand, built.seats[0]?.supply.roads]).toEqual(
      [1, {}, 14],
    );
  });

  it('refuses a side off the network, a taken side, an empty supply and an empty hand', () => {
    const ready = withHand(withHomeAndRoad(makeMainPhase(0)), 0, { wood: 1, brick: 1 });
    expect(refusalOf(ready, 0, { type: 'place-road', edge: getEdgeBetween(ready, 12, 11) })).toBe(
      'not-connected-to-network',
    );
    expect(
      refusalOf(ready, 0, { type: 'place-road', edge: getEdgeBetween(ready, HOME, ROAD_END) }),
    ).toBe('spot-taken');
    const edge = getEdgeBetween(ready, 15, 14);
    const emptySupply = changeSeat(ready, 0, {
      freeRoads: 1,
      supply: { settlements: 5, cities: 4, roads: 0, ships: 0 },
    });
    expect(refusalOf(emptySupply, 0, { type: 'place-road', edge })).toBe('no-pieces-left');
    expect(refusalOf(withHand(ready, 0, { wood: 1 }), 0, { type: 'place-road', edge })).toBe(
      'insufficient-resources',
    );
  });

  it('wins the longest road on the fifth road', () => {
    const main = makeMainPhase(0);
    const four = withHand(
      withRoads(withBuilding(main, 0, 0), 0, listPathEdges(main, [0, 1, 2, 14, 19])),
      0,
      { wood: 1, brick: 1 },
    );
    expect(four.awards.longestRoad).toBeNull();
    expect(
      act(four, 0, { type: 'place-road', edge: getEdgeBetween(four, 19, 29) }).awards.longestRoad,
    ).toBe(0);
  });
});

describe('building a city', () => {
  it('replaces an own settlement, which goes back to the supply', () => {
    const ready = withHand(withBuilding(withBuilding(makeMainPhase(0), 0, HOME), 0, 12), 0, {
      wheat: 2,
      ore: 3,
    });
    const built = act(ready, 0, { type: 'place-city', vertex: HOME });
    expect([built.buildings, built.seats[0]?.supply, built.seats[0]?.hand]).toEqual([
      [
        { vertex: HOME, seat: 0, kind: 'city' },
        { vertex: 12, seat: 0, kind: 'settlement' },
      ],
      { settlements: 6, cities: 3, roads: 15, ships: 0 },
      {},
    ]);
  });

  it('refuses an empty corner, an opponent piece, a city, an empty supply and an empty hand', () => {
    const ready = withHand(
      withBuilding(withBuilding(withBuilding(makeMainPhase(0), 0, HOME), 1, 12), 0, 41, 'city'),
      0,
      {
        wheat: 2,
        ore: 3,
      },
    );
    expect(refusalOf(ready, 0, { type: 'place-city', vertex: 15 })).toBe('spot-not-legal');
    expect(refusalOf(ready, 0, { type: 'place-city', vertex: 12 })).toBe('not-your-piece');
    expect(refusalOf(ready, 0, { type: 'place-city', vertex: 41 })).toBe('spot-taken');
    const emptySupply = changeSeat(ready, 0, {
      supply: { settlements: 5, cities: 0, roads: 15, ships: 0 },
    });
    expect(refusalOf(emptySupply, 0, { type: 'place-city', vertex: HOME })).toBe('no-pieces-left');
    expect(
      refusalOf(withHand(ready, 0, { wheat: 2, ore: 2 }), 0, { type: 'place-city', vertex: HOME }),
    ).toBe('insufficient-resources');
  });
});
