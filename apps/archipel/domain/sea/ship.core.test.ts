import { describe, expect, it } from 'vitest';
import type { EdgeId } from '../board/board.types';
import { requireTile } from '../board/board-graph.core';
import { isSeaTile } from '../board/coast.core';
import type { GameState } from '../game-state.types';
import { settleLongestRoad } from '../rules/award.core';
import {
  changeSeat,
  listPathEdges,
  MOMENT,
  withBuilding,
  withHand,
  withRoads,
} from '../rules/game-fixture.test-utils';
import { EMPTY_TURN_FLAGS, requireSeat } from '../rules/game-access.core';
import { readCount } from '../rules/hand.core';
import type { Play } from '../rules/play.core';
import { findIslandOfVertex } from './island.core';
import { requireSea } from './sea-access.core';
import {
  getSeaPath,
  listCoastalVertices,
  listSeaEdgesAt,
  MAIN_ISLAND,
  makeSeaMain,
  withSea,
  withShips,
} from './sea-fixture.test-utils';
import { isShipOpen, prepareMoveShip, prepareShip, SHIP_COST } from './ship.core';

const BASE = makeSeaMain();
const COAST = listCoastalVertices(BASE, MAIN_ISLAND)[0] ?? 0;
const PATH = getSeaPath(BASE, COAST, (vertex) => {
  const island = findIslandOfVertex(BASE.board, vertex);
  return island !== null && island !== MAIN_ISLAND;
});
const EDGES = listPathEdges(BASE, PATH);
const FIRST = EDGES[0] ?? 0;
const SECOND = EDGES[1] ?? 0;
const SIDE =
  listSeaEdgesAt(BASE, PATH[1] ?? 0).find((edge) => edge !== FIRST && edge !== SECOND) ?? 0;
const WOOL_TILE = 30;
const NEXT_WOOL_TILE = 31;
const LAND_EDGE =
  BASE.board.edges.find(
    (edge) => edge.tiles.includes(WOOL_TILE) && edge.tiles.includes(NEXT_WOOL_TILE),
  )?.id ?? 0;
const SHIP_HAND = { wood: 1, wool: 1 };

function applyPlay(play: Play): GameState {
  return play.apply({ outcome: null, at: MOMENT, revision: 1 });
}

function settled(seat = 0): GameState {
  return withHand(withBuilding(makeSeaMain(seat), 0, COAST), 0, SHIP_HAND);
}

function seaTileOf(state: GameState, edge: EdgeId): number {
  return (
    state.board.edges[edge]?.tiles.find((tile) => isSeaTile(requireTile(state.board, tile))) ?? 0
  );
}

// @FollowsBlueprint test-pure-unit
describe('prepareShip', () => {
  it('refuses outside the seat own building time', () => {
    expect(prepareShip({ ...settled(), phase: 'roll' }, 0, FIRST).refusal).toBe('wrong-phase');
    expect(prepareShip(settled(1), 0, FIRST).refusal).toBe('not-your-turn');
  });

  it('refuses a spot that is missing, inland, taken or off the network', () => {
    const state = settled();
    expect(prepareShip(state, 0, 9999).refusal).toBe('spot-not-legal');
    expect(prepareShip(state, 0, LAND_EDGE).refusal).toBe('not-coastal');
    expect(prepareShip(withRoads(state, 1, [FIRST]), 0, FIRST).refusal).toBe('spot-taken');
    expect(prepareShip(withShips(state, 1, [FIRST]), 0, FIRST).refusal).toBe('spot-taken');
    expect(prepareShip(state, 0, SECOND).refusal).toBe('not-connected-to-network');
    expect(prepareShip(state, 1, FIRST).refusal).toBe('not-your-turn');
  });

  it('refuses a spot beside the pirate, without a ship in supply or without the cards', () => {
    const state = settled();
    const besidePirate = withSea(state, { pirate: seaTileOf(state, FIRST) });
    expect(prepareShip(besidePirate, 0, FIRST).refusal).toBe('pirate-blocks');
    const noShips = changeSeat(state, 0, {
      supply: { ...requireSeat(state, 0).supply, ships: 0 },
    });
    expect(prepareShip(noShips, 0, FIRST).refusal).toBe('no-pieces-left');
    expect(prepareShip(withHand(state, 0, { wood: 1 }), 0, FIRST).refusal).toBe(
      'insufficient-resources',
    );
    expect(prepareShip(state, 0, FIRST).refusal).toBeNull();
  });

  it('is stopped by an opponent building on the shared corner', () => {
    const blocked = withShips(withBuilding(settled(), 1, PATH[1] ?? 0), 0, [FIRST]);
    expect(prepareShip(blocked, 0, SECOND).refusal).toBe('not-connected-to-network');
  });

  it('pays the cost, uses a ship from supply and remembers it was placed this turn', () => {
    const state = settled();
    const placed = applyPlay(prepareShip(state, 0, FIRST));
    expect(requireSea(placed).ships).toEqual([{ edge: FIRST, seat: 0 }]);
    expect(placed.seats[0]?.hand).toEqual({});
    expect(readCount(placed.bank, 'wool')).toBe(readCount(state.bank, 'wool') + 1);
    expect(placed.seats[0]?.supply.ships).toBe((state.seats[0]?.supply.ships ?? 0) - 1);
    expect(placed.seats[0]?.thisTurn.shipsPlaced).toEqual([FIRST]);
    expect(SHIP_COST).toEqual(SHIP_HAND);
  });

  it('counts ships in the longest road, so the fifth linked ship takes the award', () => {
    const fourShips = withShips(settled(), 0, EDGES.slice(0, 4));
    expect(EDGES.length).toBeGreaterThanOrEqual(5);
    expect(settleLongestRoad(fourShips).awards.longestRoad).toBeNull();
    const fifth = applyPlay(prepareShip(fourShips, 0, EDGES[4] ?? 0));
    expect(fifth.awards.longestRoad).toBe(0);
  });
});

describe('isShipOpen', () => {
  it('is open while one end touches nothing of its seat, closed once both ends are held', () => {
    const one = withShips(settled(), 0, [FIRST]);
    const two = withShips(one, 0, [SECOND]);
    expect(isShipOpen(one, { edge: FIRST, seat: 0 })).toBe(true);
    expect(isShipOpen(two, { edge: FIRST, seat: 0 })).toBe(false);
    expect(isShipOpen(two, { edge: SECOND, seat: 0 })).toBe(true);
    const byRoad = withRoads(one, 0, [SIDE]);
    expect(isShipOpen(byRoad, { edge: FIRST, seat: 0 })).toBe(false);
    const byOpponent = withShips(one, 1, [SECOND]);
    expect(isShipOpen(byOpponent, { edge: FIRST, seat: 0 })).toBe(true);
    const farBuilding = withBuilding(one, 1, PATH[1] ?? 0);
    expect(isShipOpen(farBuilding, { edge: FIRST, seat: 0 })).toBe(true);
    const ownFarBuilding = withBuilding(one, 0, PATH[1] ?? 0);
    expect(isShipOpen(ownFarBuilding, { edge: FIRST, seat: 0 })).toBe(false);
  });
});

describe('prepareMoveShip', () => {
  const twoShips = withShips(settled(), 0, [FIRST, SECOND]);

  it('refuses outside the seat own main phase', () => {
    expect(prepareMoveShip({ ...twoShips, phase: 'build-window' }, 0, SECOND, SIDE).refusal).toBe(
      'wrong-phase',
    );
    expect(prepareMoveShip(twoShips, 1, SECOND, SIDE).refusal).toBe('not-your-turn');
  });

  it('refuses a missing ship or one of another seat', () => {
    expect(prepareMoveShip(twoShips, 0, LAND_EDGE, SIDE).refusal).toBe('spot-not-legal');
    const theirs = withShips(twoShips, 1, [EDGES[2] ?? 0]);
    expect(prepareMoveShip(theirs, 0, EDGES[2] ?? 0, SIDE).refusal).toBe('not-your-piece');
  });

  it('refuses a second move, a ship placed this turn, a move in place and a closed ship', () => {
    const moved = changeSeat(twoShips, 0, {
      thisTurn: { ...EMPTY_TURN_FLAGS, hasMovedShip: true },
    });
    expect(prepareMoveShip(moved, 0, SECOND, SIDE).refusal).toBe('ship-not-movable');
    const fresh = changeSeat(twoShips, 0, {
      thisTurn: { ...EMPTY_TURN_FLAGS, shipsPlaced: [SECOND] },
    });
    expect(prepareMoveShip(fresh, 0, SECOND, SIDE).refusal).toBe('ship-not-movable');
    expect(prepareMoveShip(twoShips, 0, SECOND, SECOND).refusal).toBe('ship-not-movable');
    expect(prepareMoveShip(twoShips, 0, FIRST, SIDE).refusal).toBe('ship-not-movable');
    expect(prepareMoveShip(twoShips, 0, SECOND, SIDE).refusal).toBeNull();
  });

  it('refuses a ship beside the pirate, a destination beside it or off the network', () => {
    const atOrigin = withSea(twoShips, {
      pirate:
        twoShips.board.edges[SECOND]?.tiles.find(
          (tile) => !(twoShips.board.edges[SIDE]?.tiles.includes(tile) ?? false),
        ) ?? 0,
    });
    expect(prepareMoveShip(atOrigin, 0, SECOND, SIDE).refusal).toBe('pirate-blocks');
    const atDestination = withSea(twoShips, {
      pirate:
        twoShips.board.edges[SIDE]?.tiles.find(
          (tile) => !(twoShips.board.edges[SECOND]?.tiles.includes(tile) ?? false),
        ) ?? 0,
    });
    expect(prepareMoveShip(atDestination, 0, SECOND, SIDE).refusal).toBe('pirate-blocks');
    expect(prepareMoveShip(twoShips, 0, SECOND, EDGES[3] ?? 0).refusal).toBe(
      'not-connected-to-network',
    );
  });

  it('moves the ship for free, once, and settles the longest road again', () => {
    const fiveShips = settleLongestRoad(withShips(settled(), 0, EDGES.slice(0, 5)));
    expect(fiveShips.awards.longestRoad).toBe(0);
    const tail = EDGES[4] ?? 0;
    const side = listSeaEdgesAt(fiveShips, PATH[1] ?? 0).find(
      (edge) => edge !== FIRST && edge !== SECOND,
    );
    const moved = applyPlay(prepareMoveShip(fiveShips, 0, tail, side ?? 0));
    expect(requireSea(moved).ships.map((ship) => ship.edge)).toEqual([...EDGES.slice(0, 4), side]);
    expect(moved.seats[0]?.hand).toEqual(SHIP_HAND);
    expect(moved.seats[0]?.thisTurn.hasMovedShip).toBe(true);
    expect(moved.awards.longestRoad).toBeNull();
  });
});
