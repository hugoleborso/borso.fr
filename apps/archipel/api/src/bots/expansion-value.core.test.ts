import { describe, expect, it } from 'vitest';
import type { Action } from '@domain/action.types';
import type { ProgressCardPlay } from '@domain/cities/cities.types';
import {
  makeCitiesMain,
  makeDefender,
  withCities,
  withDefenders,
  withImprovement,
} from '@domain/cities/cities-fixture.test-utils';
import type { GameState } from '@domain/game-state.types';
import { makeMainPhase, withBuilding, withHand } from '@domain/rules/game-fixture.test-utils';
import { viewOf } from './bot-game.test-utils';
import {
  CITY_WALL_VALUE,
  DEFENDER_VALUE,
  IMPROVEMENT_VALUE,
  ROAD_BUILDING_BONUS,
  projectAction,
  readPosition,
} from './bot-position.core';
import { STYLE_WEIGHTS } from './bot-styles.core';
import {
  BLOCKER_SWEEP_SHARE,
  IDLE_DEFENDER_COST,
  IMPROVEMENT_LEVEL_VALUE,
  METROPOLIS_POINTS_VALUE,
  isBarbarianThreat,
  projectSolidAction,
} from './expansion-value.core';
import { scoreBlockerTarget } from './solid-threat.core';

const WEIGHTS = STYLE_WEIGHTS.builder;
const OWN_CITY = 30;
const OTHER_CORNER = 43;

function citiesWithOwnCity(): GameState {
  return withBuilding(makeCitiesMain(0), 0, OWN_CITY, 'city');
}

function bonusOf(state: GameState, action: Action): number {
  const view = viewOf(state, 0);
  return projectSolidAction(view, readPosition(view), action, WEIGHTS).bonus;
}

function progress(card: ProgressCardPlay): Action {
  return { type: 'play-progress-card', card };
}

// @FollowsBlueprint test-pure-unit
describe('isBarbarianThreat', () => {
  it('warns when the barbarians are two steps away and the active defense is short', () => {
    const near = withCities(citiesWithOwnCity(), { barbarianPosition: 5 });
    expect(isBarbarianThreat(viewOf(near, 0))).toBe(true);
    expect(isBarbarianThreat(viewOf(withCities(near, { barbarianPosition: 4 }), 0))).toBe(false);
    const defended = withDefenders(near, [makeDefender(1, 0, { isActive: true })]);
    expect(isBarbarianThreat(viewOf(defended, 0))).toBe(false);
    const idle = withDefenders(near, [makeDefender(1, 0)]);
    expect(isBarbarianThreat(viewOf(idle, 0))).toBe(true);
    const theirs = withCities(withBuilding(makeCitiesMain(0), 1, OWN_CITY, 'city'), {
      barbarianPosition: 6,
    });
    expect(isBarbarianThreat(viewOf(theirs, 0))).toBe(false);
    expect(isBarbarianThreat(viewOf(makeMainPhase(0), 0))).toBe(false);
  });

  it('counts only its own cities as a target and only the cities of the table as strength', () => {
    const settled = withCities(
      withBuilding(withBuilding(makeCitiesMain(0), 0, OWN_CITY), 1, OTHER_CORNER, 'city'),
      { barbarianPosition: 6 },
    );
    expect(isBarbarianThreat(viewOf(settled, 0))).toBe(false);
    const near = withCities(citiesWithOwnCity(), { barbarianPosition: 6 });
    const defended = withDefenders(withBuilding(near, 0, OTHER_CORNER), [
      makeDefender(1, 0, { isActive: true }),
    ]);
    expect(isBarbarianThreat(viewOf(defended, 0))).toBe(false);
    const twoCities = withDefenders(withBuilding(near, 0, OTHER_CORNER, 'city'), [
      makeDefender(1, 0, { isActive: true }),
    ]);
    expect(isBarbarianThreat(viewOf(twoCities, 0))).toBe(true);
  });
});

describe('projectSolidAction', () => {
  it('moves a ship from one edge to another', () => {
    const view = viewOf(makeMainPhase(0), 0);
    const position = {
      ...readPosition(view),
      roads: [
        { edge: 3, seat: 0 },
        { edge: 4, seat: 1 },
      ],
    };
    const moved = projectSolidAction(
      view,
      position,
      { type: 'move-ship', from: 3, to: 9 },
      WEIGHTS,
    );
    expect(moved.roads).toEqual([
      { edge: 9, seat: 0 },
      { edge: 4, seat: 1 },
    ]);
  });

  it('values an improvement by its level and by the metropolis it takes', () => {
    const third = withImprovement(withHand(citiesWithOwnCity(), 0, { paper: 4 }), 0, 'science', 3);
    const improve: Action = { type: 'improve-city', track: 'science' };
    expect(bonusOf(third, improve)).toBe(IMPROVEMENT_VALUE + METROPOLIS_POINTS_VALUE + 4);
    const first = withHand(citiesWithOwnCity(), 0, { paper: 1 });
    expect(bonusOf(first, improve)).toBe(IMPROVEMENT_VALUE + IMPROVEMENT_LEVEL_VALUE);
    const held = withCities(withImprovement(third, 1, 'science', 4), {
      metropolises: [{ track: 'science', vertex: 0, seat: 1 }],
    });
    expect(bonusOf(held, improve)).toBe(IMPROVEMENT_VALUE + 4);
    const beaten = withCities(withImprovement(third, 1, 'science', 3), {
      metropolises: [{ track: 'science', vertex: 0, seat: 1 }],
    });
    expect(bonusOf(beaten, improve)).toBe(IMPROVEMENT_VALUE + METROPOLIS_POINTS_VALUE + 4);
    const own = withCities(withImprovement(third, 0, 'science', 4), {
      metropolises: [{ track: 'science', vertex: OWN_CITY, seat: 0 }],
    });
    expect(bonusOf(own, improve)).toBe(IMPROVEMENT_VALUE + 5);
    expect(bonusOf(makeMainPhase(0), improve)).toBe(IMPROVEMENT_VALUE);
    const otherTrack = withCities(third, {
      metropolises: [{ track: 'trade', vertex: OWN_CITY, seat: 0 }],
    });
    expect(bonusOf(otherTrack, improve)).toBe(IMPROVEMENT_VALUE + METROPOLIS_POINTS_VALUE + 4);
  });

  it('builds defenders only against a barbarian threat', () => {
    const calm = withHand(citiesWithOwnCity(), 0, { wool: 1, ore: 1, wheat: 1 });
    const near = withCities(calm, { barbarianPosition: 6 });
    for (const action of [
      { type: 'build-defender', vertex: 0 },
      { type: 'activate-defender', vertex: 0 },
      { type: 'promote-defender', vertex: 0 },
    ] as const) {
      expect(bonusOf(near, action)).toBe(2 * DEFENDER_VALUE);
      expect(bonusOf(calm, action)).toBe(DEFENDER_VALUE - IDLE_DEFENDER_COST);
    }
  });

  it('builds a wall for a crowded hand or a barbarian threat', () => {
    const wall: Action = { type: 'build-city-wall', vertex: OWN_CITY };
    const crowded = withHand(citiesWithOwnCity(), 0, { brick: 6 });
    expect(bonusOf(crowded, wall)).toBe(2 * CITY_WALL_VALUE);
    const crowdedGift: Action = progress({ kind: 'free-city-wall', vertex: OWN_CITY });
    expect(bonusOf(crowded, crowdedGift)).toBe(2 * CITY_WALL_VALUE);
    const light = withHand(citiesWithOwnCity(), 0, { brick: 5 });
    expect(bonusOf(light, wall)).toBe(CITY_WALL_VALUE);
    expect(bonusOf(withCities(light, { barbarianPosition: 6 }), wall)).toBe(2 * CITY_WALL_VALUE);
  });

  it('plays each progress card for what it brings', () => {
    const table = withHand(withHand(withBuilding(citiesWithOwnCity(), 1, 43), 1, { ore: 3 }), 2, {
      wool: 2,
    });
    const view = viewOf(table, 0);
    const position = readPosition(view);
    const project = (card: ProgressCardPlay) =>
      projectSolidAction(view, position, progress(card), WEIGHTS);
    expect(project({ kind: 'double-wheat' }).hand).toEqual({ wheat: 2 });
    expect(project({ kind: 'double-ore' }).hand).toEqual({ ore: 2 });
    expect(project({ kind: 'resource-levy', resource: 'ore' }).hand).toEqual({ ore: 1 });
    expect(project({ kind: 'resource-levy', resource: 'brick' }).hand).toEqual({});
    const homeless = withHand(withBuilding(makeCitiesMain(0), 1, OTHER_CORNER), 1, { ore: 3 });
    const rich = viewOf(withHand(withHand(homeless, 2, { wool: 2 }), 0, { ore: 6 }), 0);
    const levy = progress({ kind: 'resource-levy', resource: 'ore' });
    expect(projectSolidAction(rich, readPosition(rich), levy, WEIGHTS).hand).toEqual({ ore: 7 });
    expect(project({ kind: 'commodity-levy', commodity: 'cloth' }).hand).toEqual({ cloth: 1 });
    expect(project({ kind: 'free-roads' }).bonus).toBe(ROAD_BUILDING_BONUS);
    expect(project({ kind: 'free-city-wall', vertex: OWN_CITY }).bonus).toBe(CITY_WALL_VALUE);
    expect(project({ kind: 'activate-all-defenders' }).bonus).toBe(-IDLE_DEFENDER_COST);
    expect(project({ kind: 'blocker-sweep', tile: 25 }).bonus).toBeCloseTo(
      BLOCKER_SWEEP_SHARE * scoreBlockerTarget(view, 25),
    );
    expect(project({ kind: 'spy', victim: 1 })).toEqual(position);
  });

  it('projects any other move as an Amateur would', () => {
    const view = viewOf(withHand(makeMainPhase(0), 0, { wood: 4 }), 0);
    const trade: Action = { type: 'trade-with-bank', give: { wood: 4 }, receive: { ore: 1 } };
    const position = readPosition(view);
    expect(projectSolidAction(view, position, trade, WEIGHTS)).toEqual(
      projectAction(view, position, trade, WEIGHTS),
    );
  });
});
