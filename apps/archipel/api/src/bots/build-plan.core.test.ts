import { describe, expect, it } from 'vitest';
import type { Action } from '@domain/action.types';
import type { GameState } from '@domain/game-state.types';
import {
  changeSeat,
  listPathEdges,
  makeMainPhase,
  withBuilding,
  withHand,
  withRoads,
} from '@domain/rules/game-fixture.test-utils';
import { BUILD_COSTS } from '@domain/rules/build-cost.core';
import { viewOf } from './bot-game.test-utils';
import { projectAction, readPosition } from './bot-position.core';
import { STYLE_WEIGHTS } from './bot-styles.core';
import { planBuild, planTrades } from './build-plan.core';
import { scoreGreedyValue } from './greedy-value.core';

const WOOD_PORT_CORNER = 3;
const RICH_CORNER = 43;
const POOR_CORNER = 0;
const OWN_ROAD_END = 39;
const WEIGHTS = STYLE_WEIGHTS.builder;

function trade(give: string, rate: number, receive: string): Action {
  return { type: 'trade-with-bank', give: { [give]: rate }, receive: { [receive]: 1 } };
}

function planOf(state: GameState): ReturnType<typeof planBuild> {
  const view = viewOf(state, 0);
  return planBuild(view, readPosition(view), WEIGHTS, (position, action) =>
    projectAction(view, position, action, WEIGHTS),
  );
}

function valueAfter(state: GameState, actions: readonly Action[]): number {
  const view = viewOf(state, 0);
  const final = actions.reduce(
    (position, action) => projectAction(view, position, action, WEIGHTS),
    readPosition(view),
  );
  return scoreGreedyValue(final, WEIGHTS);
}

// @FollowsBlueprint test-pure-unit
describe('planTrades', () => {
  const rates = new Map([
    ['wood', 2],
    ['brick', 4],
  ] as const);

  it('trades its spare cards for each card a build misses, two at most', () => {
    expect(planTrades({ wheat: 2, ore: 3 }, BUILD_COSTS.city, rates)).toEqual([]);
    expect(planTrades({ wheat: 2, ore: 2, wood: 2 }, BUILD_COSTS.city, rates)).toEqual([
      trade('wood', 2, 'ore'),
    ]);
    expect(planTrades({ wheat: 1, ore: 2, wood: 2, brick: 4 }, BUILD_COSTS.city, rates)).toEqual([
      trade('wood', 2, 'wheat'),
      trade('brick', 4, 'ore'),
    ]);
  });

  it('pays with the card it holds most spare of, never one the build needs', () => {
    expect(planTrades({ wheat: 2, ore: 2, wood: 2, brick: 5 }, BUILD_COSTS.city, rates)).toEqual([
      trade('brick', 4, 'ore'),
    ]);
    const wheatRates = new Map([
      ['wheat', 2],
      ['wood', 2],
    ] as const);
    expect(planTrades({ wheat: 3, ore: 2, wood: 2 }, BUILD_COSTS.city, wheatRates)).toEqual([
      trade('wood', 2, 'ore'),
    ]);
  });

  it('gives up past two trades or without a card to spare', () => {
    expect(planTrades({ ore: 2, wood: 6 }, BUILD_COSTS.city, rates)).toBeNull();
    expect(planTrades({ wheat: 2, ore: 2, wood: 1 }, BUILD_COSTS.city, rates)).toBeNull();
    expect(planTrades({ wheat: 2, ore: 2, wool: 9 }, BUILD_COSTS.city, rates)).toBeNull();
  });
});

describe('planBuild', () => {
  it('plans two port trades and the city they pay for on its own settlement', () => {
    const table = withBuilding(
      withBuilding(withBuilding(makeMainPhase(0), 0, WOOD_PORT_CORNER), 0, 30, 'city'),
      1,
      RICH_CORNER,
    );
    const ready = withHand(table, 0, { wheat: 1, ore: 2, wood: 4 });
    const first = trade('wood', 2, 'wheat');
    expect(planOf(ready)).toEqual({
      first,
      value: valueAfter(ready, [
        first,
        trade('wood', 2, 'ore'),
        { type: 'place-city', vertex: WOOD_PORT_CORNER },
      ]),
    });
  });

  it('plans the city on its best settlement, wherever that settlement is listed', () => {
    const table = withBuilding(
      withBuilding(
        withBuilding(withBuilding(makeMainPhase(0), 0, POOR_CORNER), 0, WOOD_PORT_CORNER),
        0,
        30,
        'city',
      ),
      1,
      RICH_CORNER,
    );
    const ready = withHand(table, 0, { wheat: 1, ore: 2, wood: 4 });
    const trades = [trade('wood', 2, 'wheat'), trade('wood', 2, 'ore')];
    const atPort = valueAfter(ready, [...trades, { type: 'place-city', vertex: WOOD_PORT_CORNER }]);
    const atPoor = valueAfter(ready, [...trades, { type: 'place-city', vertex: POOR_CORNER }]);
    expect(atPort).toBeGreaterThan(atPoor);
    expect(planOf(ready)?.value).toBe(atPort);
  });

  it('plans no city on a city or on the settlement of another seat', () => {
    const table = withBuilding(withBuilding(makeMainPhase(0), 0, 30, 'city'), 1, RICH_CORNER);
    const short = withHand(table, 0, { wheat: 2, ore: 2, wood: 4 });
    expect(planOf({ ...short, decks: { ...short.decks, developmentCards: {} } })).toBeUndefined();
  });

  it('plans a settlement on a free corner of its own road', () => {
    const roads = withRoads(withBuilding(makeMainPhase(0), 0, 30), 0, [49, 50]);
    const rival = withRoads(roads, 1, listPathEdges(roads, [RICH_CORNER, 34]));
    const short = withHand(rival, 0, { wood: 1, brick: 1, wheat: 1, ore: 4 });
    const first = trade('ore', 4, 'wool');
    expect(planOf(short)).toEqual({
      first,
      value: valueAfter(short, [first, { type: 'place-settlement', vertex: OWN_ROAD_END }]),
    });
    expect(
      planOf(changeSeat(short, 0, { supply: { settlements: 0, cities: 4, roads: 13, ships: 0 } })),
    ).toBeUndefined();
  });

  it('plans a development card while the deck holds one, and no city without a city left', () => {
    const cardShort = withHand(makeMainPhase(0), 0, { wheat: 1, ore: 1, wood: 4 });
    const first = trade('wood', 4, 'wool');
    expect(planOf(cardShort)).toEqual({
      first,
      value: valueAfter(cardShort, [first, { type: 'buy-development-card' }]),
    });
    const empty = { ...cardShort, decks: { ...cardShort.decks, developmentCards: {} } };
    expect(planOf(empty)).toBeUndefined();
    const noCity = changeSeat(
      withHand(withBuilding(makeMainPhase(0), 0, WOOD_PORT_CORNER), 0, {
        wheat: 2,
        ore: 2,
        wood: 2,
      }),
      0,
      { supply: { settlements: 4, cities: 0, roads: 15, ships: 0 } },
    );
    expect(planOf({ ...noCity, decks: empty.decks })).toBeUndefined();
  });

  it('starts with the very trade the rules list, and plans nothing the bank cannot pay', () => {
    const cardShort = withHand(makeMainPhase(0), 0, { wheat: 1, ore: 1, wood: 4, brick: 5 });
    expect(planOf(cardShort)?.first).toEqual(trade('brick', 4, 'wool'));
    const noWool = { ...cardShort, bank: { ...cardShort.bank, wool: 0 } };
    expect(viewOf(noWool, 0).legalActions).toContainEqual(trade('brick', 4, 'ore'));
    expect(planOf(noWool)).toBeUndefined();
  });
});
