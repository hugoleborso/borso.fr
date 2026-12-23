import { describe, expect, it } from 'vitest';
import { requireEdge, requireTile, requireVertex } from '../board/board-graph.core';
import { isLandTile } from '../board/coast.core';
import { getSeaRoute } from '../combinations/combination-fixture.test-utils';
import type { GameState } from '../game-state.types';
import {
  act,
  getEdgeBetween,
  makeMainPhase,
  refusalOf,
  withBuilding,
  withHand,
  withRoads,
} from '../rules/game-fixture.test-utils';
import { measureLongestRoad } from '../rules/award.core';
import { listLegalActions } from '../rules/legal-actions.core';
import { withShips } from '../sea/sea-fixture.test-utils';
import {
  CITIES_POINT_TARGET,
  CUT_CORNER,
  FIVE_ROAD_PATH,
  makeCitiesMain,
  makeDefender,
  SIX_ROAD_PATH,
  withDefenders,
  withImprovement,
  withPath,
  withRoadHolder,
} from './cities-fixture.test-utils';

function makeRecruiter(): GameState {
  const main = makeCitiesMain(0);
  const roads = withRoads(main, 0, [getEdgeBetween(main, 0, 1), getEdgeBetween(main, 1, 2)]);
  return withHand(withBuilding(roads, 0, 0), 0, { wool: 3, ore: 3, wheat: 2 });
}

// @FollowsBlueprint test-pure-unit
describe('prepareBuildDefender', () => {
  it('stands a defender only on land, never at open sea at the end of a ship', () => {
    const main = withHand(
      makeMainPhase(0, { expansions: ['sea', 'cities'], pointTarget: CITIES_POINT_TARGET }),
      0,
      { wool: 1, ore: 1 },
    );
    const route = getSeaRoute(main);
    const sailing = withShips(withBuilding(main, 0, route.coast), 0, route.edges);
    const openSea =
      route.edges
        .flatMap((edge) => requireEdge(main.board, edge).vertices)
        .find((vertex) =>
          requireVertex(main.board, vertex).tiles.every(
            (tile) => !isLandTile(requireTile(main.board, tile)),
          ),
        ) ?? 0;
    expect(refusalOf(sailing, 0, { type: 'build-defender', vertex: openSea })).toBe(
      'spot-not-legal',
    );
    expect(refusalOf(sailing, 0, { type: 'build-defender', vertex: 9999 })).toBe('spot-not-legal');
  });

  it('stands a basic inactive defender on a free vertex of the seat road network', () => {
    const built = act(makeRecruiter(), 0, { type: 'build-defender', vertex: 2 });
    expect(built.cities?.defenders).toEqual([makeDefender(0, 2)]);
    expect(built.seats[0]?.hand).toEqual({ wool: 2, ore: 2, wheat: 2 });
  });

  it('refuses a taken vertex, a vertex off the network, a third basic defender and a short hand', () => {
    const recruiter = makeRecruiter();
    expect(refusalOf(recruiter, 0, { type: 'build-defender', vertex: 0 })).toBe('spot-taken');
    const guarded = withDefenders(recruiter, [makeDefender(1, 2)]);
    expect(refusalOf(guarded, 0, { type: 'build-defender', vertex: 2 })).toBe('spot-taken');
    expect(refusalOf(recruiter, 0, { type: 'build-defender', vertex: 3 })).toBe(
      'not-connected-to-network',
    );
    const two = withDefenders(recruiter, [makeDefender(0, 40), makeDefender(0, 41)]);
    expect(refusalOf(two, 0, { type: 'build-defender', vertex: 1 })).toBe('no-pieces-left');
    const oneBasic = withDefenders(recruiter, [
      makeDefender(0, 40),
      makeDefender(0, 41, { level: 'strong' }),
    ]);
    expect(refusalOf(oneBasic, 0, { type: 'build-defender', vertex: 1 })).toBeNull();
    expect(
      refusalOf(withHand(recruiter, 0, { wool: 1 }), 0, { type: 'build-defender', vertex: 1 }),
    ).toBe('insufficient-resources');
    expect(refusalOf(recruiter, 1, { type: 'build-defender', vertex: 1 })).toBe('not-your-turn');
  });
});

describe('a vertex a defender holds', () => {
  const SETTLER_HAND = { wood: 2, brick: 2, wheat: 1, wool: 1 };

  function makeSettler(): GameState {
    const main = makeCitiesMain(0);
    const roads = withRoads(main, 0, [getEdgeBetween(main, 0, 1), getEdgeBetween(main, 1, 2)]);
    return withHand(withBuilding(roads, 0, 0), 0, SETTLER_HAND);
  }

  it.each([0, 1])(
    'keeps every seat from building a settlement on the vertex a defender holds: seat %i',
    (seat) => {
      const settler = makeSettler();
      const build = { type: 'place-settlement', vertex: 2 } as const;
      expect(refusalOf(settler, 0, build)).toBeNull();
      expect(listLegalActions(settler, 0)).toContainEqual(build);
      const guarded = withDefenders(settler, [makeDefender(seat, 2)]);
      expect(refusalOf(guarded, 0, build)).toBe('spot-taken');
      expect(listLegalActions(guarded, 0)).not.toContainEqual(build);
    },
  );

  it('leaves the vertices beside a defender free for a settlement', () => {
    const guarded = withDefenders(makeSettler(), [makeDefender(1, 3)]);
    expect(refusalOf(guarded, 0, { type: 'place-settlement', vertex: 2 })).toBeNull();
  });

  it.each([false, true])(
    'stops a road at a rival defender, active %s, unless the route reaches the edge from its other end',
    (isActive) => {
      const settler = makeSettler();
      const guarded = withDefenders(settler, [makeDefender(1, 2, { isActive })]);
      const road = { type: 'place-road', edge: getEdgeBetween(guarded, 2, 3) } as const;
      expect(refusalOf(guarded, 0, road)).toBe('not-connected-to-network');
      expect(listLegalActions(guarded, 0)).not.toContainEqual(road);
      expect(refusalOf(withBuilding(guarded, 0, 3), 0, road)).toBeNull();
      expect(refusalOf(withPath(guarded, 0, [3, 4]), 0, road)).toBeNull();
      const own = withDefenders(settler, [makeDefender(0, 2, { isActive })]);
      expect(refusalOf(own, 0, road)).toBeNull();
    },
  );

  it('stops a ship at a rival defender, and never at an own one', () => {
    const main = withHand(
      makeMainPhase(0, { expansions: ['sea', 'cities'], pointTarget: CITIES_POINT_TARGET }),
      0,
      { wood: 1, wool: 1 },
    );
    const { coast, edges } = getSeaRoute(main);
    const ship = { type: 'place-ship', edge: edges[0] ?? -1 } as const;
    const landed = withRoads(
      main,
      0,
      requireVertex(main.board, coast)
        .edges.filter((edge) => edge !== ship.edge)
        .slice(0, 1),
    );
    expect(refusalOf(withDefenders(landed, [makeDefender(0, coast)]), 0, ship)).toBeNull();
    expect(refusalOf(withDefenders(landed, [makeDefender(1, coast)]), 0, ship)).toBe(
      'not-connected-to-network',
    );
  });

  it.each([false, true])(
    'cuts the longest road of a rival like a settlement, active %s, and never its own',
    (isActive) => {
      const path = withPath(makeCitiesMain(0), 0, SIX_ROAD_PATH);
      const measureBeside = (seat: number): number =>
        measureLongestRoad(withDefenders(path, [makeDefender(seat, CUT_CORNER, { isActive })]), 0);
      expect([measureBeside(0), measureBeside(1)]).toEqual([6, 3]);
    },
  );
});

describe('the longest road once a defender is built', () => {
  function makeSiege(pointTarget = CITIES_POINT_TARGET): GameState {
    const main = makeMainPhase(0, { expansions: ['cities'], pointTarget });
    const held = withPath(withRoadHolder(main, 1), 0, [CUT_CORNER, 15]);
    return withHand(held, 0, { wool: 1, ore: 1 });
  }

  const BUILD = { type: 'build-defender', vertex: CUT_CORNER } as const;

  it('leaves the holder it cuts, for nobody when no seat has a long enough road', () => {
    expect(act(makeSiege(), 0, BUILD).awards.longestRoad).toBeNull();
  });

  it('goes to the unique leader, who wins at once when it reaches the target', () => {
    const siege = withPath(makeSiege(), 0, FIVE_ROAD_PATH);
    expect(act(siege, 0, BUILD).awards.longestRoad).toBe(0);
    const won = act(withPath(makeSiege(2), 0, FIVE_ROAD_PATH), 0, BUILD);
    expect([won.phase, won.winner]).toEqual(['finished', 0]);
  });
});

describe('prepareActivateDefender', () => {
  it('activates an own inactive defender for one wheat', () => {
    const guarded = withDefenders(makeRecruiter(), [makeDefender(0, 2), makeDefender(0, 1)]);
    const active = act(guarded, 0, { type: 'activate-defender', vertex: 2 });
    expect(active.cities?.defenders.map((defender) => defender.isActive)).toEqual([true, false]);
    expect(active.seats[0]?.hand.wheat).toBe(1);
  });

  it('refuses another seat defender, an active one and a hand with no wheat', () => {
    const guarded = withDefenders(makeRecruiter(), [
      makeDefender(1, 2),
      makeDefender(0, 1, { isActive: true }),
      makeDefender(0, 3),
    ]);
    expect(refusalOf(guarded, 0, { type: 'activate-defender', vertex: 2 })).toBe('not-your-piece');
    expect(refusalOf(guarded, 0, { type: 'activate-defender', vertex: 9 })).toBe('not-your-piece');
    expect(refusalOf(guarded, 0, { type: 'activate-defender', vertex: 1 })).toBe('invalid-choice');
    expect(refusalOf(withHand(guarded, 0, {}), 0, { type: 'activate-defender', vertex: 3 })).toBe(
      'insufficient-resources',
    );
  });
});

describe('preparePromoteDefender', () => {
  it('raises an own defender one level for wool and ore and keeps it active', () => {
    const guarded = withDefenders(makeRecruiter(), [makeDefender(0, 2, { isActive: true })]);
    const promoted = act(guarded, 0, { type: 'promote-defender', vertex: 2 });
    expect(promoted.cities?.defenders).toEqual([
      makeDefender(0, 2, { isActive: true, level: 'strong' }),
    ]);
    expect(promoted.seats[0]?.hand).toEqual({ wool: 2, ore: 2, wheat: 2 });
  });

  it('makes a mighty defender only from the third politics level', () => {
    const guarded = withDefenders(makeRecruiter(), [makeDefender(0, 2, { level: 'strong' })]);
    expect(refusalOf(guarded, 0, { type: 'promote-defender', vertex: 2 })).toBe(
      'defender-not-allowed',
    );
    const politician = withImprovement(guarded, 0, 'politics', 3);
    const mighty = act(politician, 0, { type: 'promote-defender', vertex: 2 });
    expect(mighty.cities?.defenders[0]?.level).toBe('mighty');
    expect(refusalOf(mighty, 0, { type: 'promote-defender', vertex: 2 })).toBe(
      'defender-level-maxed',
    );
  });

  it('refuses another seat defender, a full next level and a short hand', () => {
    const guarded = withDefenders(makeRecruiter(), [
      makeDefender(1, 3),
      makeDefender(0, 2),
      makeDefender(0, 40, { level: 'strong' }),
      makeDefender(0, 41, { level: 'strong' }),
    ]);
    expect(refusalOf(guarded, 0, { type: 'promote-defender', vertex: 3 })).toBe('not-your-piece');
    expect(refusalOf(guarded, 0, { type: 'promote-defender', vertex: 2 })).toBe('no-pieces-left');
    const room = withDefenders(makeRecruiter(), [makeDefender(0, 2)]);
    expect(
      refusalOf(withHand(room, 0, { ore: 1 }), 0, { type: 'promote-defender', vertex: 2 }),
    ).toBe('insufficient-resources');
  });
});
