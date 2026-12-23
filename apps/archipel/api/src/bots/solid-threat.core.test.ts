import { describe, expect, it } from 'vitest';
import type { Action } from '@domain/action.types';
import type { GameState, PendingDecision } from '@domain/game-state.types';
import { makeMainPhase, withBuilding, withHand } from '@domain/rules/game-fixture.test-utils';
import { makeSeaMain, withShips } from '@domain/sea/sea-fixture.test-utils';
import { viewOf } from './bot-game.test-utils';
import { chooseOptionByValue } from './bot-decision.core';
import {
  chooseSolidOption,
  isFeedingTheLeader,
  measureScarcity,
  measureThreat,
  scoreBlockerTarget,
  scoreStealVictim,
} from './solid-threat.core';

const WHEAT_SIX = 23;
const WHEAT_FIVE = 24;
const WHEAT_SIX_SOUTH = 25;
const ORE_FIVE = 26;
const AVERAGE_PIPS = 58 / 5;
const ORE_TILES: ReadonlySet<number> = new Set([10, 26, 29]);
const DESERT_FACE = { kind: 'revealed', terrain: 'desert', numberToken: null } as const;
const GOLD_SIX_FACE = { kind: 'revealed', terrain: 'gold', numberToken: 6 } as const;

function awaiting(state: GameState, decision: PendingDecision): GameState {
  return { ...state, phase: 'awaiting-decisions', pending: [decision] };
}

function optionsOf(state: GameState, type: Action['type']): Action[] {
  return viewOf(state, 0).legalActions.filter((action) => action.type === type);
}

function withPoints(state: GameState, seat: number, corners: readonly number[]): GameState {
  return corners.reduce((placed, corner) => withBuilding(placed, seat, corner), state);
}

// @FollowsBlueprint test-pure-unit
describe('measureThreat', () => {
  it('adds the leader share and the share of a seat two points from the target', () => {
    const table = withPoints(makeMainPhase(0), 2, [0, 20]);
    expect(measureThreat(viewOf(table, 0), 1)).toBe(1);
    expect(measureThreat(viewOf(table, 0), 2)).toBe(3);
    const near = withPoints(table, 2, [8, 12, 34, 38, 47, 50]);
    expect(measureThreat(viewOf(near, 0), 2)).toBe(6);
    const almost = withPoints(table, 1, [8, 12, 34, 38, 47, 50, 53]);
    expect(measureThreat(viewOf(almost, 0), 1)).toBe(3);
    expect(measureThreat(viewOf(withPoints(almost, 1, [41]), 0), 1)).toBe(6);
  });
});

describe('isFeedingTheLeader', () => {
  it('names the leader only while it is ahead of the bot', () => {
    const table = withPoints(makeMainPhase(0), 2, [0, 20]);
    expect(isFeedingTheLeader(viewOf(table, 0), 2)).toBe(true);
    expect(isFeedingTheLeader(viewOf(table, 0), 1)).toBe(false);
    const level = withPoints(table, 0, [8, 12]);
    expect(isFeedingTheLeader(viewOf(level, 0), 2)).toBe(false);
    const second = withPoints(withPoints(table, 1, [8, 12]), 2, [34, 38]);
    expect(isFeedingTheLeader(viewOf(second, 0), 1)).toBe(false);
  });
});

describe('measureScarcity', () => {
  it('rates a resource by the average pips of all resources over its own', () => {
    const view = viewOf(makeMainPhase(0), 0);
    expect(measureScarcity(view, 'ore')).toBeCloseTo(AVERAGE_PIPS / 9);
    expect(measureScarcity(view, 'wheat')).toBeCloseTo(AVERAGE_PIPS / 17);
    const barren = {
      ...view,
      board: {
        ...view.board,
        tiles: view.board.tiles.map((tile) =>
          ORE_TILES.has(tile.id) ? { ...tile, face: DESERT_FACE } : tile,
        ),
      },
    };
    expect(measureScarcity(barren, 'ore')).toBeCloseTo((58 - 9) / 5);
  });
});

describe('scoreBlockerTarget', () => {
  it('weighs each building by its level, its seat threat and its resource scarcity', () => {
    const table = withBuilding(withBuilding(makeMainPhase(0), 1, 30), 2, 43, 'city');
    const view = viewOf(table, 0);
    const wheat = AVERAGE_PIPS / 17;
    expect(scoreBlockerTarget(view, WHEAT_SIX)).toBeCloseTo(5 * wheat);
    expect(scoreBlockerTarget(view, WHEAT_SIX_SOUTH)).toBeCloseTo(2 * 5 * wheat * 3);
    expect(scoreBlockerTarget(view, 16)).toBe(0);
    const own = withBuilding(table, 0, 41);
    expect(scoreBlockerTarget(viewOf(own, 0), WHEAT_FIVE)).toBeCloseTo(4 * wheat - 3 * 4);
  });

  it('rates a gold tile at nothing, since it yields no resource to deny', () => {
    const view = viewOf(withBuilding(makeMainPhase(0), 1, 30), 0);
    const golden = {
      ...view,
      board: {
        ...view.board,
        tiles: view.board.tiles.map((tile) =>
          tile.id === WHEAT_SIX ? { ...tile, face: GOLD_SIX_FACE } : tile,
        ),
      },
    };
    expect(scoreBlockerTarget(golden, WHEAT_SIX)).toBe(0);
  });
});

describe('scoreStealVictim', () => {
  it('rates a victim by its threat and its cards, and an empty hand at nothing', () => {
    const table = withHand(withHand(makeMainPhase(0), 1, { ore: 2 }), 2, { ore: 4 });
    expect(scoreStealVictim(viewOf(table, 0), 1)).toBe(3);
    expect(scoreStealVictim(viewOf(table, 0), 2)).toBe(3 * 5);
    expect(scoreStealVictim(viewOf(withHand(table, 1, {}), 0), 1)).toBe(0);
  });
});

describe('chooseSolidOption', () => {
  it('blocks the scarcer resource where an Amateur blocks the richer tile', () => {
    const table = withBuilding(withBuilding(makeMainPhase(0), 1, 30), 1, 43);
    const state = awaiting(table, { kind: 'move-blocker', seat: 0, blockers: ['blocker'] });
    const options = optionsOf(state, 'move-blocker');
    expect(chooseSolidOption(viewOf(state, 0), options, 'merchant')).toEqual({
      type: 'move-blocker',
      blocker: 'blocker',
      tile: ORE_FIVE,
    });
    expect(chooseOptionByValue(viewOf(state, 0), options, 'merchant')).not.toEqual({
      type: 'move-blocker',
      blocker: 'blocker',
      tile: ORE_FIVE,
    });
  });

  it('rates the leader tile above a richer tile of a seat that trails', () => {
    const table = withBuilding(withBuilding(makeMainPhase(0), 1, 30, 'city'), 2, 43);
    const trailing = viewOf(table, 0);
    expect(scoreBlockerTarget(trailing, WHEAT_SIX)).toBeGreaterThan(
      scoreBlockerTarget(trailing, WHEAT_SIX_SOUTH),
    );
    const leading = viewOf({ ...table, awards: { ...table.awards, largestArmy: 2 } }, 0);
    expect(scoreBlockerTarget(leading, WHEAT_SIX_SOUTH)).toBeGreaterThan(
      scoreBlockerTarget(leading, WHEAT_SIX),
    );
  });

  it('steals from the most threatening seat with cards', () => {
    const table = withHand(withHand(withPoints(makeMainPhase(0), 2, [0, 20]), 1, { ore: 5 }), 2, {
      ore: 1,
    });
    const options: Action[] = [
      { type: 'steal', victim: 1 },
      { type: 'steal', victim: 2 },
    ];
    expect(chooseSolidOption(viewOf(table, 0), options, 'merchant')).toEqual({
      type: 'steal',
      victim: 1,
    });
    const leaderRich = withHand(table, 2, { ore: 3 });
    expect(chooseSolidOption(viewOf(leaderRich, 0), options, 'merchant')).toEqual({
      type: 'steal',
      victim: 2,
    });
  });

  it('chooses any other decision as an Amateur would', () => {
    const view = viewOf(makeSeaMain(0), 0);
    const options: Action[] = [
      { type: 'choose-gold', resources: { wool: 1 } },
      { type: 'choose-gold', resources: { ore: 1 } },
    ];
    for (const listed of [options, options.toReversed()]) {
      expect(chooseSolidOption(view, listed, 'builder')).toEqual(
        chooseOptionByValue(view, listed, 'builder'),
      );
    }
    const kept: Action = { type: 'relocate-defender', to: 30 };
    const relocations: Action[] = [{ type: 'relocate-defender', to: null }, kept];
    expect(chooseSolidOption(view, relocations, 'builder')).toEqual(kept);
    const pirate: Action[] = [{ type: 'move-blocker', blocker: 'pirate', tile: 0 }];
    expect(chooseSolidOption(view, pirate, 'builder')).toEqual(pirate[0]);
    const sea = withShips(withShips(makeSeaMain(0), 1, [3]), 0, [9]);
    const shipping = awaiting(sea, { kind: 'move-blocker', seat: 0, blockers: ['pirate'] });
    const pirateMoves = optionsOf(shipping, 'move-blocker');
    for (const listed of [pirateMoves, pirateMoves.toReversed()]) {
      expect(chooseSolidOption(viewOf(shipping, 0), listed, 'merchant')).toEqual(
        chooseOptionByValue(viewOf(shipping, 0), listed, 'merchant'),
      );
    }
  });
});
