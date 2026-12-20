import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import {
  act,
  getEdgeBetween,
  listPathEdges,
  refusalOf,
  withBuilding,
  withRoads,
} from '../rules/game-fixture.test-utils';
import { makeCitiesMain, makeDefender, withDefenders } from './cities-fixture.test-utils';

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
