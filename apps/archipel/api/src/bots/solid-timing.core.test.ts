import { describe, expect, it } from 'vitest';
import type { DicePair } from '@domain/dice.types';
import type { GameState } from '@domain/game-state.types';
import {
  listPathEdges,
  makeMainPhase,
  withBuilding,
  withDevelopmentCards,
  withRoads,
} from '@domain/rules/game-fixture.test-utils';
import { viewOf } from './bot-game.test-utils';
import {
  MONOPOLY_FRESH_MINIMUM,
  chooseTimedCard,
  countFreshCards,
  isRoadRaceOn,
} from './solid-timing.core';

const LAND_PATH: readonly number[] = [30, 29, 19, 18, 8, 7, 6, 9, 0];
const WHEAT_SIX = 23;
const DOUBLE_THREE: DicePair = [3, 3];
const DOUBLE_FOUR: DicePair = [4, 4];

function roadsAlong(state: GameState, seat: number, count: number, from = 0): GameState {
  return withRoads(state, seat, listPathEdges(state, LAND_PATH.slice(from, from + count + 1)));
}

function afterRoll(state: GameState, dice: DicePair): GameState {
  return { ...state, diceHistory: [{ revision: 1, dice, eventDie: null, roller: 0 }] };
}

// @FollowsBlueprint test-pure-unit
describe('isRoadRaceOn', () => {
  it('races when two more roads would take the award', () => {
    const four = roadsAlong(makeMainPhase(0), 0, 4);
    expect(isRoadRaceOn(viewOf(four, 0))).toBe(true);
    expect(isRoadRaceOn(viewOf(roadsAlong(makeMainPhase(0), 0, 2), 0))).toBe(false);
    expect(isRoadRaceOn(viewOf(roadsAlong(makeMainPhase(0), 0, 3), 0))).toBe(true);
    const beaten = roadsAlong(four, 1, 6, 2);
    expect(isRoadRaceOn(viewOf(beaten, 0))).toBe(false);
    const close = roadsAlong(four, 1, 5, 3);
    expect(isRoadRaceOn(viewOf(close, 0))).toBe(true);
  });

  it('defends the award once a rival comes within one road', () => {
    const held = roadsAlong(makeMainPhase(0), 0, 5);
    const holding = { ...held, awards: { ...held.awards, longestRoad: 0 } };
    expect(isRoadRaceOn(viewOf(roadsAlong(holding, 1, 4, 4), 0))).toBe(true);
    expect(isRoadRaceOn(viewOf(roadsAlong(holding, 1, 3, 5), 0))).toBe(false);
  });
});

describe('countFreshCards', () => {
  it('counts what the opponents received from the last roll, twice for a city', () => {
    const table = afterRoll(withBuilding(makeMainPhase(0), 1, 30), DOUBLE_THREE);
    expect(countFreshCards(viewOf(table, 0), 'wheat')).toBe(1);
    expect(countFreshCards(viewOf(table, 0), 'brick')).toBe(0);
    const city = afterRoll(withBuilding(makeMainPhase(0), 1, 30, 'city'), DOUBLE_THREE);
    expect(countFreshCards(viewOf(city, 0), 'wheat')).toBe(2);
    expect(countFreshCards(viewOf({ ...city, blocker: WHEAT_SIX }, 0), 'wheat')).toBe(0);
    expect(countFreshCards(viewOf(city, 1), 'wheat')).toBe(0);
    expect(countFreshCards(viewOf(withBuilding(makeMainPhase(0), 1, 30), 0), 'wheat')).toBe(0);
  });
});

describe('chooseTimedCard', () => {
  it('plays a monopoly on the card the table just received', () => {
    const table = withBuilding(
      withBuilding(withBuilding(makeMainPhase(0), 1, 30, 'city'), 2, 43),
      3,
      25,
    );
    const holding = afterRoll(withDevelopmentCards(table, 0, { monopoly: 1 }), DOUBLE_THREE);
    expect(chooseTimedCard(viewOf(holding, 0))).toEqual({
      type: 'play-development-card',
      card: { kind: 'monopoly', resource: 'wheat' },
    });
    const thin = afterRoll(
      withDevelopmentCards(withBuilding(makeMainPhase(0), 1, 30, 'city'), 0, { monopoly: 1 }),
      DOUBLE_THREE,
    );
    expect(chooseTimedCard(viewOf(thin, 0))).toBeNull();
  });

  it('plays a monopoly from three fresh cards, on the first resource of a tie', () => {
    const table = withBuilding(
      withBuilding(withBuilding(withBuilding(makeMainPhase(0), 1, 0, 'city'), 2, 3), 3, 11, 'city'),
      3,
      6,
    );
    const holding = afterRoll(withDevelopmentCards(table, 0, { monopoly: 1 }), DOUBLE_FOUR);
    expect(countFreshCards(viewOf(holding, 0), 'brick')).toBe(MONOPOLY_FRESH_MINIMUM);
    expect(countFreshCards(viewOf(holding, 0), 'wool')).toBe(MONOPOLY_FRESH_MINIMUM);
    expect(chooseTimedCard(viewOf(holding, 0))).toEqual({
      type: 'play-development-card',
      card: { kind: 'monopoly', resource: 'brick' },
    });
  });

  it('never plays another card for a knight or for road building', () => {
    const blocked = withDevelopmentCards(
      { ...withBuilding(makeMainPhase(0), 0, 30), blocker: WHEAT_SIX },
      0,
      { 'road-building': 1 },
    );
    expect(chooseTimedCard(viewOf(blocked, 0))).toBeNull();
    const racing = withDevelopmentCards(roadsAlong(makeMainPhase(0), 0, 4), 0, { monopoly: 1 });
    expect(chooseTimedCard(viewOf(racing, 0))).toBeNull();
  });

  it('plays road building in a road race and a knight on its blocked tile', () => {
    const racing = withDevelopmentCards(roadsAlong(makeMainPhase(0), 0, 4), 0, {
      'road-building': 1,
    });
    expect(chooseTimedCard(viewOf(racing, 0))).toEqual({
      type: 'play-development-card',
      card: { kind: 'road-building' },
    });
    const calm = withDevelopmentCards(roadsAlong(makeMainPhase(0), 0, 1), 0, {
      'road-building': 1,
    });
    expect(chooseTimedCard(viewOf(calm, 0))).toBeNull();
    const blocked = withDevelopmentCards(
      { ...withBuilding(makeMainPhase(0), 0, 30), blocker: WHEAT_SIX },
      0,
      { knight: 1 },
    );
    expect(chooseTimedCard(viewOf(blocked, 0))).toEqual({
      type: 'play-development-card',
      card: { kind: 'knight' },
    });
    const free = withDevelopmentCards(withBuilding(makeMainPhase(0), 0, 30), 0, { knight: 1 });
    expect(chooseTimedCard(viewOf(free, 0))).toBeNull();
  });
});
