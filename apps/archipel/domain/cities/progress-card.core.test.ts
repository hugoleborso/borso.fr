import { describe, expect, it } from 'vitest';
import { requireVertex } from '../board/board-graph.core';
import type { GameState } from '../game-state.types';
import {
  act,
  changeSeat,
  refusalOf,
  withBuilding,
  withHand,
  withRoads,
} from '../rules/game-fixture.test-utils';
import { STARTING_SUPPLY } from '../rules/initial-state.core';
import {
  makeCitiesMain,
  makeCitiesRollPhase,
  makeDefender,
  withCitiesSeat,
  withDefenders,
} from './cities-fixture.test-utils';
import type { ProgressCardCounts } from './cities.types';

const SEA_TILE = 0;

function makeHolder(cards: ProgressCardCounts): GameState {
  return withCitiesSeat(withBuilding(makeCitiesMain(0), 0, 1, 'city'), 0, {
    progressCards: cards,
  });
}

// @FollowsBlueprint test-pure-unit
describe('preparePlayProgressCard', () => {
  it('takes two wheat or two ore from the bank and puts the card back under its deck', () => {
    const holder = makeHolder({ 'double-wheat': 1, 'double-ore': 2 });
    const wheat = act(holder, 0, { type: 'play-progress-card', card: { kind: 'double-wheat' } });
    expect(wheat.seats[0]?.hand).toEqual({ wheat: 2 });
    expect(wheat.cities?.seats[0]?.progressCards).toEqual({ 'double-ore': 2 });
    expect(wheat.cities?.progressDecks.science['double-wheat']).toBe(3);
    const ore = act(holder, 0, { type: 'play-progress-card', card: { kind: 'double-ore' } });
    expect([ore.seats[0]?.hand, ore.bank.ore]).toEqual([{ ore: 2 }, 17]);
    const poorBank = { ...holder, bank: { ...holder.bank, ore: 1 } };
    expect(
      refusalOf(poorBank, 0, { type: 'play-progress-card', card: { kind: 'double-ore' } }),
    ).toBe('bank-empty');
  });

  it('gives two free roads, or what is left of the road pieces', () => {
    const holder = makeHolder({ 'free-roads': 1 });
    const roads = act(holder, 0, { type: 'play-progress-card', card: { kind: 'free-roads' } });
    expect(roads.seats[0]?.freeRoads).toBe(2);
    const lastRoad = changeSeat(holder, 0, { supply: { ...STARTING_SUPPLY, roads: 1 } });
    const one = act(lastRoad, 0, { type: 'play-progress-card', card: { kind: 'free-roads' } });
    expect(one.seats[0]?.freeRoads).toBe(1);
  });

  it('refuses the free roads a seat could not lay', () => {
    const holder = makeHolder({ 'free-roads': 1 });
    const roads = { type: 'play-progress-card', card: { kind: 'free-roads' } } as const;
    const refuse = (change: Parameters<typeof changeSeat>[2]) =>
      refusalOf(changeSeat(holder, 0, change), 0, roads);
    expect([
      refuse({ supply: { ...STARTING_SUPPLY, roads: 0 } }),
      refuse({ freeRoads: 2 }),
      refuse({ freeRoads: 1, supply: { ...STARTING_SUPPLY, roads: 1 } }),
      refuse({ freeRoads: 1 }),
    ]).toEqual(['no-pieces-left', 'no-pieces-left', 'no-pieces-left', null]);
    expect(refusalOf({ ...holder, buildings: [] }, 0, roads)).toBe('spot-not-legal');
    const [first = -1, ...others] = requireVertex(holder.board, 1).edges;
    const closed = withRoads(holder, 1, others);
    expect(refusalOf(closed, 0, roads)).toBeNull();
    expect(refusalOf(withRoads(closed, 1, [first]), 0, roads)).toBe('spot-not-legal');
  });

  it('refuses a levy of a card no other seat holds', () => {
    const holder = withHand(makeHolder({ 'resource-levy': 1, 'commodity-levy': 1 }), 0, {
      ore: 2,
      coin: 1,
    });
    expect([
      refusalOf(holder, 0, {
        type: 'play-progress-card',
        card: { kind: 'resource-levy', resource: 'ore' },
      }),
      refusalOf(holder, 0, {
        type: 'play-progress-card',
        card: { kind: 'commodity-levy', commodity: 'coin' },
      }),
    ]).toEqual(['invalid-choice', 'invalid-choice']);
  });

  it('refuses to activate defenders when the seat has none left idle', () => {
    const holder = withDefenders(makeHolder({ 'activate-all-defenders': 1 }), [
      makeDefender(0, 2, { isActive: true }),
      makeDefender(1, 30),
    ]);
    expect(
      refusalOf(holder, 0, {
        type: 'play-progress-card',
        card: { kind: 'activate-all-defenders' },
      }),
    ).toBe('invalid-choice');
  });

  it('walls an own city for free, under the rules of a bought wall', () => {
    const holder = makeHolder({ 'free-city-wall': 1 });
    const walled = act(holder, 0, {
      type: 'play-progress-card',
      card: { kind: 'free-city-wall', vertex: 1 },
    });
    expect([walled.cities?.cityWalls, walled.seats[0]?.hand]).toEqual([[1], {}]);
    expect(
      refusalOf(holder, 0, {
        type: 'play-progress-card',
        card: { kind: 'free-city-wall', vertex: 2 },
      }),
    ).toBe('not-your-piece');
  });

  it('takes one card of the named kind from every other seat that holds one', () => {
    const holder = withHand(
      withHand(makeHolder({ 'resource-levy': 1, 'commodity-levy': 1 }), 1, { ore: 2, coin: 1 }),
      3,
      { ore: 1 },
    );
    const levied = act(holder, 0, {
      type: 'play-progress-card',
      card: { kind: 'resource-levy', resource: 'ore' },
    });
    expect(levied.seats.map((seat) => seat.hand)).toEqual([
      { ore: 2 },
      { ore: 1, coin: 1 },
      {},
      {},
    ]);
    const coins = act(holder, 0, {
      type: 'play-progress-card',
      card: { kind: 'commodity-levy', commodity: 'coin' },
    });
    expect(coins.seats.map((seat) => seat.hand)).toEqual([{ coin: 1 }, { ore: 2 }, {}, { ore: 1 }]);
  });

  it('activates every own defender and no other', () => {
    const holder = withDefenders(makeHolder({ 'activate-all-defenders': 1 }), [
      makeDefender(0, 2),
      makeDefender(1, 30),
      makeDefender(0, 3),
    ]);
    const active = act(holder, 0, {
      type: 'play-progress-card',
      card: { kind: 'activate-all-defenders' },
    });
    expect(active.cities?.defenders.map((defender) => defender.isActive)).toEqual([
      true,
      false,
      true,
    ]);
  });

  it('moves the blocker to another land tile without a theft', () => {
    const holder = withBuilding(makeHolder({ 'blocker-sweep': 1 }), 1, 30);
    const swept = act(holder, 0, {
      type: 'play-progress-card',
      card: { kind: 'blocker-sweep', tile: 23 },
    });
    expect([swept.blocker, swept.pending, swept.phase]).toEqual([23, [], 'main']);
    const sweep = (tile: number) =>
      refusalOf(holder, 0, { type: 'play-progress-card', card: { kind: 'blocker-sweep', tile } });
    expect([sweep(holder.blocker), sweep(SEA_TILE), sweep(999)]).toEqual([
      'blocker-must-move',
      'spot-not-legal',
      'spot-not-legal',
    ]);
  });

  it('refuses a card the seat does not hold, a card that would change nothing, and outside the seat own main phase', () => {
    const holder = makeHolder({ sabotage: 1, 'double-ore': 1 });
    expect(refusalOf(holder, 0, { type: 'play-progress-card', card: { kind: 'free-roads' } })).toBe(
      'card-not-playable',
    );
    expect(refusalOf(holder, 0, { type: 'play-progress-card', card: { kind: 'sabotage' } })).toBe(
      'invalid-choice',
    );
    expect(refusalOf(holder, 1, { type: 'play-progress-card', card: { kind: 'double-ore' } })).toBe(
      'not-your-turn',
    );
    const rolling = withCitiesSeat(makeCitiesRollPhase(0), 0, {
      progressCards: { 'double-ore': 1 },
    });
    expect(
      refusalOf(rolling, 0, { type: 'play-progress-card', card: { kind: 'double-ore' } }),
    ).toBe('wrong-phase');
  });
});
