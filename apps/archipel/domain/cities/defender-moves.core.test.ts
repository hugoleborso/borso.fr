import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import {
  act,
  getEdgeBetween,
  listPathEdges,
  makeMainPhase,
  refusalOf,
  withBuilding,
  withRoads,
} from '../rules/game-fixture.test-utils';
import { makeRushWith } from '../combinations/combination-fixture.test-utils';
import {
  CUT_CORNER,
  FIVE_ROAD_PATH,
  makeCitiesMain,
  makeDefender,
  SIX_ROAD_PATH,
  withDefenders,
  withPath,
  withRoadHolder,
} from './cities-fixture.test-utils';

const DESERT_CORNER = 15;

function makeKnights(): GameState {
  const main = makeCitiesMain(0);
  const roads = withRoads(main, 0, listPathEdges(main, [0, 1, 2, 14, 15]));
  const theirs = withRoads(roads, 1, [getEdgeBetween(main, 7, 8)]);
  return withDefenders(withBuilding(theirs, 0, 0), [
    makeDefender(0, 1, { isActive: true }),
    makeDefender(0, 2, { isActive: true, level: 'strong' }),
    makeDefender(0, DESERT_CORNER, { isActive: true }),
    makeDefender(1, 14),
    makeDefender(1, 8, { level: 'strong' }),
  ]);
}

// @FollowsBlueprint test-pure-unit
describe('prepareMoveDefender', () => {
  it('moves an own active defender along the network and leaves it spent', () => {
    const knights = { ...makeKnights(), buildings: [] };
    const moved = act(knights, 0, { type: 'move-defender', from: 1, to: 0 });
    expect(moved.cities?.defenders[0]).toEqual(
      makeDefender(0, 0, { isActive: false, hasActedThisTurn: true }),
    );
  });

  it('refuses a defender that is not ready and a destination that is taken or off the network', () => {
    const knights = makeKnights();
    const tired = withDefenders(knights, [
      makeDefender(0, 3, { hasActedThisTurn: true, isActive: true }),
    ]);
    expect(refusalOf(knights, 0, { type: 'move-defender', from: 14, to: 3 })).toBe(
      'not-your-piece',
    );
    expect(
      refusalOf(withDefenders(knights, [makeDefender(0, 9)]), 0, {
        type: 'move-defender',
        from: 9,
        to: 3,
      }),
    ).toBe('defender-inactive');
    expect(refusalOf(tired, 0, { type: 'move-defender', from: 3, to: 4 })).toBe(
      'defender-already-acted',
    );
    expect(refusalOf(knights, 0, { type: 'move-defender', from: 1, to: 0 })).toBe('spot-taken');
    expect(refusalOf(knights, 0, { type: 'move-defender', from: 1, to: 2 })).toBe('spot-taken');
    expect(refusalOf(knights, 0, { type: 'move-defender', from: 1, to: 30 })).toBe(
      'not-connected-to-network',
    );
    expect(refusalOf(knights, 1, { type: 'move-defender', from: 14, to: 7 })).toBe('not-your-turn');
  });
});

describe('prepareDisplaceDefender', () => {
  it('pushes a weaker rival defender off and lets its owner relocate it', () => {
    const displaced = act(makeKnights(), 0, { type: 'displace-defender', from: 2, to: 14 });
    expect(displaced.phase).toBe('awaiting-decisions');
    expect(displaced.pending).toEqual([
      { kind: 'relocate-defender', seat: 1, from: 14, level: 'basic' },
    ]);
    expect(displaced.cities?.defenders.map((defender) => defender.vertex)).toEqual([
      1,
      14,
      DESERT_CORNER,
      8,
    ]);
    expect(displaced.cities?.defenders[1]).toEqual(
      makeDefender(0, 14, { level: 'strong', hasActedThisTurn: true }),
    );
    const relocated = act(displaced, 1, { type: 'relocate-defender', to: 7 });
    expect([relocated.phase, relocated.pending]).toEqual(['main', []]);
    expect(relocated.cities?.defenders.at(-1)).toEqual(makeDefender(1, 7));
    const removed = act(displaced, 1, { type: 'relocate-defender', to: null });
    expect(removed.cities?.defenders).toHaveLength(4);
  });

  it('refuses an empty or own target, a target as strong and a target off the network', () => {
    const knights = makeKnights();
    expect(refusalOf(knights, 0, { type: 'displace-defender', from: 2, to: 3 })).toBe(
      'invalid-choice',
    );
    expect(refusalOf(knights, 0, { type: 'displace-defender', from: 2, to: 1 })).toBe(
      'invalid-choice',
    );
    expect(refusalOf(knights, 0, { type: 'displace-defender', from: 1, to: 14 })).toBe(
      'invalid-choice',
    );
    expect(refusalOf(knights, 0, { type: 'displace-defender', from: 2, to: 8 })).toBe(
      'invalid-choice',
    );
    const weakRival = withDefenders(knights, [makeDefender(1, 30)]);
    expect(refusalOf(weakRival, 0, { type: 'displace-defender', from: 2, to: 30 })).toBe(
      'not-connected-to-network',
    );
    expect(refusalOf(knights, 0, { type: 'displace-defender', from: 14, to: 1 })).toBe(
      'not-your-piece',
    );
  });

  it('refuses a relocation outside the decisions, by another seat or onto a taken vertex', () => {
    const displaced = act(makeKnights(), 0, { type: 'displace-defender', from: 2, to: 14 });
    expect(refusalOf(makeKnights(), 1, { type: 'relocate-defender', to: 7 })).toBe('wrong-phase');
    expect(refusalOf(displaced, 0, { type: 'relocate-defender', to: 7 })).toBe('nothing-to-decide');
    expect(refusalOf(displaced, 1, { type: 'relocate-defender', to: 8 })).toBe('spot-taken');
    expect(refusalOf(displaced, 1, { type: 'relocate-defender', to: 30 })).toBe(
      'not-connected-to-network',
    );
  });
});

describe('prepareChaseBlocker', () => {
  it('spends a defender beside the blocker to move it, then the turn goes on', () => {
    const knights = makeKnights();
    const chased = act(knights, 0, { type: 'chase-blocker', defender: DESERT_CORNER });
    expect(chased.pending).toEqual([{ kind: 'move-blocker', seat: 0, blockers: ['blocker'] }]);
    expect(chased.cities?.defenders[2]).toEqual(
      makeDefender(0, DESERT_CORNER, { hasActedThisTurn: true }),
    );
    const moved = act(chased, 0, { type: 'move-blocker', blocker: 'blocker', tile: 30 });
    expect([moved.phase, moved.blocker]).toEqual(['main', 30]);
  });

  it('refuses a defender away from the blocker and one that is not ready', () => {
    const knights = makeKnights();
    expect(refusalOf(knights, 0, { type: 'chase-blocker', defender: 1 })).toBe('spot-not-legal');
    expect(refusalOf(knights, 0, { type: 'chase-blocker', defender: 14 })).toBe('not-your-piece');
  });
});

describe('the longest road once a defender moves', () => {
  const ONTO_CUT = { type: 'move-defender', from: 15, to: CUT_CORNER } as const;

  function withMover(state: GameState, seat: number, vertex: number): GameState {
    return withDefenders(withPath(state, seat, [CUT_CORNER, 15]), [
      makeDefender(seat, vertex, { isActive: true, level: 'strong' }),
    ]);
  }

  it('is lost where the defender arrives and comes back where it leaves', () => {
    const arrived = act(withMover(withRoadHolder(makeCitiesMain(0), 1), 0, 15), 0, ONTO_CUT);
    expect(arrived.awards.longestRoad).toBeNull();
    const standing = withMover(withPath(makeCitiesMain(0), 1, SIX_ROAD_PATH), 0, CUT_CORNER);
    const left = act(standing, 0, { type: 'move-defender', from: CUT_CORNER, to: 15 });
    expect(left.awards.longestRoad).toBe(1);
  });

  it('stays with its holder on a tie when one defender chases another off the corner', () => {
    const main = makeCitiesMain(0);
    const tied = withPath(
      withPath(withPath(main, 3, FIVE_ROAD_PATH), 1, [53, 50, 44, 41, 32, 31]),
      2,
      SIX_ROAD_PATH,
    );
    const held = { ...tied, awards: { ...tied.awards, longestRoad: 3 } };
    const rival = withDefenders(withMover(held, 0, 15), [makeDefender(1, CUT_CORNER)]);
    const chased = act(rival, 0, { type: 'displace-defender', from: 15, to: CUT_CORNER });
    expect(chased.awards.longestRoad).toBe(3);
  });

  it('goes to the player who chases the defender that cut it, then is cut where that one lands', () => {
    const cut = withPath(withPath(makeCitiesMain(0), 0, SIX_ROAD_PATH), 1, [2, 3]);
    const rival = withDefenders(withMover(cut, 0, 15), [makeDefender(1, CUT_CORNER)]);
    const chased = act(rival, 0, { type: 'displace-defender', from: 15, to: CUT_CORNER });
    expect(chased.awards.longestRoad).toBe(0);
    const landed = act(chased, 1, { type: 'relocate-defender', to: 2 });
    expect(landed.awards.longestRoad).toBeNull();
  });

  it('crowns the seat whose turn it is when a rival relocation gives it the award', () => {
    const main = makeMainPhase(0, { expansions: ['cities'], pointTarget: 2 });
    const roads = withPath(withPath(withRoadHolder(main, 2), 0, FIVE_ROAD_PATH), 1, [
      CUT_CORNER,
      15,
    ]);
    const owing: GameState = {
      ...roads,
      phase: 'awaiting-decisions',
      pending: [{ kind: 'relocate-defender', seat: 1, from: 40, level: 'basic' }],
    };
    const won = act(owing, 1, { type: 'relocate-defender', to: CUT_CORNER });
    expect([won.phase, won.winner]).toEqual(['finished', 0]);
  });

  it('crowns in a rush the seat a rival move gives the award to', () => {
    const live = makeRushWith(['cities'], { pointTarget: 3 });
    const roads = withPath(withRoadHolder(live, 2), 0, FIVE_ROAD_PATH);
    const race = withMover(withBuilding(roads, 0, 10), 1, 15);
    const won = act(race, 1, ONTO_CUT);
    expect([won.phase, won.winner]).toEqual(['finished', 0]);
  });
});
