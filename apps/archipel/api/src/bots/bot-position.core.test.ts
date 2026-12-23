import { describe, expect, it } from 'vitest';
import type { Action } from '@domain/action.types';
import {
  withCities,
  withImprovement,
  makeCitiesMain,
  makeDefender,
  withDefenders,
} from '@domain/cities/cities-fixture.test-utils';
import type { GameState } from '@domain/game-state.types';
import {
  changeSeat,
  makeLobby,
  makeMainPhase,
  withBuilding,
  withDevelopmentCards,
  withHand,
  withRoads,
} from '@domain/rules/game-fixture.test-utils';
import { STARTING_SUPPLY } from '@domain/rules/initial-state.core';
import { makeSeaMain, withShips } from '@domain/sea/sea-fixture.test-utils';
import { inSetup, viewOf } from './bot-game.test-utils';
import {
  CITY_WALL_VALUE,
  DEFENDER_VALUE,
  IMPROVEMENT_VALUE,
  KNIGHT_PLAY_BONUS,
  PROGRESS_CARD_PLAY_VALUE,
  ROAD_BUILDING_BONUS,
  buildPosition,
  projectAction,
  readPosition,
} from './bot-position.core';
import { STYLE_WEIGHTS } from './bot-styles.core';

const WEIGHTS = STYLE_WEIGHTS.merchant;

function project(state: GameState, action: Action, seat = 0) {
  const view = viewOf(state, seat);
  return projectAction(view, readPosition(view), action, WEIGHTS);
}

// @FollowsBlueprint test-pure-unit
describe('readPosition', () => {
  it('reads its own cards, pieces and points from the view, hidden points included', () => {
    const state = withDevelopmentCards(
      withHand(withBuilding(makeMainPhase(1), 1, 30), 1, { ore: 2 }),
      1,
      { 'victory-point': 1, knight: 1 },
    );
    const position = readPosition(viewOf(changeSeat(state, 1, { playedKnights: 2 }), 1));
    expect(position).toMatchObject({
      seat: 1,
      hand: { ore: 2 },
      developmentCards: { 'victory-point': 1, knight: 1 },
      playedKnights: 2,
      supply: { ...STARTING_SUPPLY, ships: 0 },
      victoryPoints: 2,
      handLimit: 7,
      developmentDeck: 25,
      opponentCount: 3,
      bonus: 0,
      blocker: state.blocker,
      defended: [],
    });
  });

  it('names the defenders on the board, whoever owns them', () => {
    const defenders = [makeDefender(0, 12), makeDefender(1, 30)];
    const guarded = withDefenders(makeCitiesMain(0), defenders);
    expect(readPosition(viewOf(guarded, 0)).defended).toEqual(defenders);
  });

  it('links ships like roads and raises the hand limit by its own walls', () => {
    const sea = withShips(makeSeaMain(0), 0, [3]);
    expect(readPosition(viewOf(sea, 0)).roads).toEqual([{ edge: 3, seat: 0 }]);
    const cities = withBuilding(withBuilding(makeCitiesMain(0), 0, 30, 'city'), 1, 41, 'city');
    const walled = withCities(withBuilding(cities, 1, 43, 'city'), { cityWalls: [30, 41, 43] });
    expect(readPosition(viewOf(walled, 0)).handLimit).toBe(9);
    expect(readPosition(viewOf(makeLobby(), 0)).roads).toEqual([]);
  });
});

describe('buildPosition', () => {
  it('keeps one network for the same roads and ships, and joins again when a ship moves', () => {
    const roads = [{ edge: 41, seat: 0 }] as const;
    const ships = [{ edge: 36, seat: 0 }] as const;
    const source = {
      ...readPosition(viewOf(makeSeaMain(0), 0)),
      cities: null,
      publicPoints: 0,
      seatCount: 4,
      roads,
    };
    const joined = buildPosition({ ...source, ships }).roads;
    expect(joined).toEqual([...roads, ...ships]);
    expect(buildPosition({ ...source, ships }).roads).toBe(joined);
    expect(buildPosition({ ...source, ships: [{ edge: 35, seat: 0 }] }).roads).toEqual([
      ...roads,
      { edge: 35, seat: 0 },
    ]);
    expect(buildPosition({ ...source, ships: [] }).roads).toBe(roads);
  });
});

describe('projectAction', () => {
  it('places a settlement for its cost, or free during setup', () => {
    const cost = { wood: 1, brick: 1, wheat: 1, wool: 1 };
    const placed = project(withHand(makeMainPhase(0), 0, { ...cost, ore: 1 }), {
      type: 'place-settlement',
      vertex: 30,
    });
    expect(placed.hand).toEqual({ ore: 1 });
    expect(placed.victoryPoints).toBe(1);
    expect(placed.supply.settlements).toBe(STARTING_SUPPLY.settlements - 1);
    expect(placed.buildings).toEqual([{ vertex: 30, seat: 0, kind: 'settlement' }]);
    const setup = inSetup(withHand(makeMainPhase(0), 0, cost));
    expect(project(setup, { type: 'place-settlement', vertex: 30 }).hand).toEqual(cost);
  });

  it('upgrades its settlement to a city for its cost', () => {
    const ready = withHand(withBuilding(makeMainPhase(0), 0, 30), 0, { wheat: 2, ore: 3 });
    const city = project(withBuilding(ready, 1, 41), { type: 'place-city', vertex: 30 });
    expect(city.buildings).toEqual([
      { vertex: 30, seat: 0, kind: 'city' },
      { vertex: 41, seat: 1, kind: 'settlement' },
    ]);
    expect(city).toMatchObject({ hand: {}, victoryPoints: 2 });
    expect(city.supply).toMatchObject({
      cities: STARTING_SUPPLY.cities - 1,
      settlements: STARTING_SUPPLY.settlements + 1,
    });
  });

  it('lays a road for its cost, free in setup or when it cannot pay', () => {
    const paid = project(withHand(makeMainPhase(0), 0, { wood: 2, brick: 1 }), {
      type: 'place-road',
      edge: 37,
    });
    expect(paid).toMatchObject({ hand: { wood: 1 }, roads: [{ edge: 37, seat: 0 }] });
    const free = project(withHand(makeMainPhase(0), 0, { wood: 1 }), {
      type: 'place-road',
      edge: 37,
    });
    expect(free.hand).toEqual({ wood: 1 });
    const setup = inSetup(withHand(makeMainPhase(0), 0, { wood: 1, brick: 1 }));
    expect(project(setup, { type: 'place-road', edge: 37 }).hand).toEqual({ wood: 1, brick: 1 });
  });

  it('places a ship for its own cost', () => {
    const shipped = project(withHand(makeSeaMain(0), 0, { wood: 1, wool: 1, brick: 1 }), {
      type: 'place-ship',
      edge: 3,
    });
    expect(shipped).toMatchObject({ hand: { brick: 1 }, roads: [{ edge: 3, seat: 0 }] });
  });

  it('buys a card for its cost and the style bonus', () => {
    const bought = project(withHand(makeMainPhase(0), 0, { wool: 1, wheat: 1, ore: 1 }), {
      type: 'buy-development-card',
    });
    expect(bought).toMatchObject({ hand: {}, bonus: WEIGHTS.developmentPurchase });
  });

  it('plays each development card for what it brings', () => {
    const holding = withDevelopmentCards(makeMainPhase(0), 0, {
      knight: 1,
      'road-building': 1,
      'year-of-plenty': 1,
      monopoly: 1,
    });
    const knight = project(holding, { type: 'play-development-card', card: { kind: 'knight' } });
    expect(knight).toMatchObject({ playedKnights: 1, bonus: KNIGHT_PLAY_BONUS });
    expect(knight.developmentCards).not.toHaveProperty('knight');
    expect(
      project(holding, { type: 'play-development-card', card: { kind: 'road-building' } }).bonus,
    ).toBe(ROAD_BUILDING_BONUS);
    expect(
      project(holding, {
        type: 'play-development-card',
        card: { kind: 'year-of-plenty', resources: ['ore', 'ore'] },
      }).hand,
    ).toEqual({ ore: 2 });
    const rich = withHand(withHand(withHand(holding, 1, { wood: 7 }), 2, { ore: 4 }), 0, {
      wood: 5,
    });
    expect(
      project(rich, { type: 'play-development-card', card: { kind: 'monopoly', resource: 'wool' } })
        .hand,
    ).toEqual({ wood: 5, wool: 2 });
  });

  it('trades with the bank, discards and takes a chosen card', () => {
    const hand = withHand(makeMainPhase(0), 0, { wood: 4, ore: 1 });
    expect(
      project(hand, { type: 'trade-with-bank', give: { wood: 4 }, receive: { wheat: 1 } }).hand,
    ).toEqual({ ore: 1, wheat: 1 });
    expect(project(hand, { type: 'discard', cards: { wood: 2 } }).hand).toEqual({
      wood: 2,
      ore: 1,
    });
    expect(project(hand, { type: 'choose-gold', resources: { brick: 2 } }).hand).toEqual({
      wood: 4,
      ore: 1,
      brick: 2,
    });
    expect(project(hand, { type: 'choose-aqueduct-resource', resource: 'ore' }).hand).toEqual({
      wood: 4,
      ore: 2,
    });
  });

  it('pays and rewards the city expansion builds', () => {
    const cities = withHand(withImprovement(makeCitiesMain(0), 0, 'trade', 1), 0, {
      cloth: 3,
      brick: 2,
      wool: 2,
      ore: 2,
      wheat: 1,
    });
    const improved = project(cities, { type: 'improve-city', track: 'trade' });
    expect(improved).toMatchObject({ bonus: IMPROVEMENT_VALUE });
    expect(improved.hand).toMatchObject({ cloth: 1 });
    expect(project(cities, { type: 'improve-city', track: 'science' }).hand).toMatchObject({
      cloth: 3,
    });
    const second = withHand(cities, 1, { cloth: 3 });
    expect(project(second, { type: 'improve-city', track: 'trade' }, 1).hand).toEqual({ cloth: 2 });
    const walled = project(cities, { type: 'build-city-wall', vertex: 30 });
    expect(walled).toMatchObject({ handLimit: 9, bonus: CITY_WALL_VALUE });
    expect(walled.hand).not.toHaveProperty('brick');
    expect(project(cities, { type: 'build-defender', vertex: 30 }).hand).toMatchObject({
      wool: 1,
      ore: 1,
    });
    expect(project(cities, { type: 'activate-defender', vertex: 30 })).toMatchObject({
      bonus: DEFENDER_VALUE,
    });
    expect(project(cities, { type: 'activate-defender', vertex: 30 }).hand).not.toHaveProperty(
      'wheat',
    );
    const promoted = project(cities, { type: 'promote-defender', vertex: 30 });
    expect(promoted.bonus).toBe(DEFENDER_VALUE);
    expect(promoted.hand).toMatchObject({ wool: 1, ore: 1 });
    expect(
      project(cities, { type: 'play-progress-card', card: { kind: 'double-ore' } }).bonus,
    ).toBe(PROGRESS_CARD_PLAY_VALUE);
  });

  it('reads no improvement cost outside the city expansion and leaves other moves alone', () => {
    const plain = withHand(makeMainPhase(0), 0, { paper: 1 });
    expect(project(plain, { type: 'improve-city', track: 'science' }).hand).toEqual({});
    const position = readPosition(viewOf(withRoads(plain, 0, [37]), 0));
    expect(projectAction(viewOf(plain, 0), position, { type: 'end-turn' }, WEIGHTS)).toBe(position);
  });
});
