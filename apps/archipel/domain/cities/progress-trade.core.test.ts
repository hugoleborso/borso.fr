import { describe, expect, it } from 'vitest';
import type { Action } from '../action.types';
import type { GameState } from '../game-state.types';
import { act, refusalOf, withBuilding, withHand } from '../rules/game-fixture.test-utils';
import { CHEAP_TRADE_RATE, computeTradeRates } from '../rules/trade-rate.core';
import { HAND_CARDS } from '../rules/hand.core';
import { makeCitiesMain, withCities, withCitiesSeat } from './cities-fixture.test-utils';
import type { ProgressCardCounts, ProgressCardPlay } from './cities.types';
import { isMerchantSpot } from './progress-trade.core';

const BRICK_EIGHT = 5;
const WOOD_TEN = 6;
const SEA_TILE = 1;
const DESERT = 16;
const BRICK_NINE = 17;

function hold(state: GameState, cards: ProgressCardCounts): GameState {
  return withCitiesSeat(state, 0, { progressCards: cards });
}

function play(card: ProgressCardPlay): Action {
  return { type: 'play-progress-card', card };
}

function makeTable(): GameState {
  const built = withBuilding(withBuilding(makeCitiesMain(0), 0, 1), 1, 30, 'city');
  return withBuilding(built, 2, 15);
}

// @FollowsBlueprint test-pure-unit
describe('the trade progress cards', () => {
  it('asks every other seat holding a commodity to give one, and refuses when none holds any', () => {
    const table = withHand(
      withHand(withHand(hold(makeTable(), { 'forced-exchange': 1 }), 0, { wool: 2 }), 1, {
        coin: 1,
      }),
      3,
      { paper: 2, wood: 1 },
    );
    const asked = act(table, 0, play({ kind: 'forced-exchange' }));
    expect([asked.phase, asked.pending]).toEqual([
      'awaiting-decisions',
      [
        { kind: 'give-commodity', seat: 1, to: 0 },
        { kind: 'give-commodity', seat: 3, to: 0 },
      ],
    ]);
    const empty = withHand(hold(makeTable(), { 'forced-exchange': 1 }), 0, { wool: 2 });
    expect(refusalOf(empty, 0, play({ kind: 'forced-exchange' }))).toBe('invalid-choice');
  });

  it('asks no more seats than the player has resources to give back, and refuses an exchange of nothing', () => {
    const givers = withHand(
      withHand(hold(makeTable(), { 'forced-exchange': 1 }), 1, { coin: 1 }),
      3,
      {
        paper: 2,
      },
    );
    const single = withHand(givers, 0, { ore: 1, cloth: 3 });
    expect(act(single, 0, play({ kind: 'forced-exchange' })).pending).toEqual([
      { kind: 'give-commodity', seat: 1, to: 0 },
    ]);
    expect(refusalOf(withHand(givers, 0, { cloth: 3 }), 0, play({ kind: 'forced-exchange' }))).toBe(
      'invalid-choice',
    );
  });

  it('takes up to two chosen cards from a seat with more public points than the player', () => {
    const table = withHand(hold(makeTable(), { 'take-from-leader': 2 }), 1, { wood: 1, ore: 4 });
    const asked = act(table, 0, play({ kind: 'take-from-leader', victim: 1 }));
    expect(asked.pending).toEqual([{ kind: 'take-cards', seat: 0, from: 1, count: 2 }]);
    const poor = withHand(table, 1, { wool: 1 });
    expect(act(poor, 0, play({ kind: 'take-from-leader', victim: 1 })).pending).toEqual([
      { kind: 'take-cards', seat: 0, from: 1, count: 1 },
    ]);
    const take = (state: GameState, victim: number) =>
      refusalOf(state, 0, play({ kind: 'take-from-leader', victim }));
    expect([take(table, 2), take(withHand(table, 1, {}), 1), take(table, 0)]).toEqual([
      'invalid-steal-target',
      'invalid-steal-target',
      'invalid-steal-target',
    ]);
  });

  it('places the merchant on a resource tile beside an own building, for a point and a cheap rate', () => {
    const table = hold(makeTable(), { 'place-merchant': 2 });
    const placed = act(table, 0, play({ kind: 'place-merchant', tile: WOOD_TEN }));
    expect(placed.cities?.merchant).toEqual({ tile: WOOD_TEN, seat: 0 });
    expect(computeTradeRates(placed, 0).wood).toBe(2);
    expect(computeTradeRates(placed, 1).wood).toBe(4);
    const moved = act(placed, 0, play({ kind: 'place-merchant', tile: BRICK_EIGHT }));
    expect(moved.cities?.merchant).toEqual({ tile: BRICK_EIGHT, seat: 0 });
    expect([computeTradeRates(moved, 0).wood, computeTradeRates(moved, 0).brick]).toEqual([4, 2]);
    expect(
      [SEA_TILE, BRICK_NINE, 999].map((tile) =>
        refusalOf(table, 0, play({ kind: 'place-merchant', tile })),
      ),
    ).toEqual(['spot-not-legal', 'spot-not-legal', 'spot-not-legal']);
    expect([isMerchantSpot(table, 2, DESERT), isMerchantSpot(table, 2, BRICK_NINE)]).toEqual([
      false,
      true,
    ]);
  });

  it('refuses the merchant on the tile it already holds, and lets another seat take it over there', () => {
    const table = withCities(hold(makeTable(), { 'place-merchant': 1 }), {
      merchant: { tile: WOOD_TEN, seat: 0 },
    });
    const place = play({ kind: 'place-merchant', tile: WOOD_TEN });
    expect(refusalOf(table, 0, place)).toBe('spot-not-legal');
    expect(refusalOf(table, 0, play({ kind: 'place-merchant', tile: BRICK_EIGHT }))).toBeNull();
    const taken = act(withCities(table, { merchant: { tile: WOOD_TEN, seat: 2 } }), 0, place);
    expect(taken.cities?.merchant).toEqual({ tile: WOOD_TEN, seat: 0 });
  });

  it('refuses cheap trades for a card the seat already trades two for one', () => {
    const table = withCities(hold(makeTable(), { 'cheap-trades': 2 }), {
      merchant: { tile: WOOD_TEN, seat: 0 },
    });
    expect(refusalOf(table, 0, play({ kind: 'cheap-trades', card: 'wood' }))).toBe(
      'invalid-choice',
    );
    const cheap = act(table, 0, play({ kind: 'cheap-trades', card: 'ore' }));
    expect(refusalOf(cheap, 0, play({ kind: 'cheap-trades', card: 'ore' }))).toBe('invalid-choice');
    expect(refusalOf(cheap, 0, play({ kind: 'cheap-trades', card: 'wool' }))).toBeNull();
  });

  it('trades the chosen card two for one until the turn ends', () => {
    const table = withCities(hold(makeTable(), { 'cheap-trades': 1 }), { merchant: null });
    const cheap = act(table, 0, play({ kind: 'cheap-trades', card: 'cloth' }));
    expect([computeTradeRates(cheap, 0).cloth, computeTradeRates(cheap, 0).paper]).toEqual([2, 4]);
    expect(computeTradeRates(cheap, 1).cloth).toBe(4);
    expect(
      HAND_CARDS.map(
        (card) => computeTradeRates(withCitiesSeat(table, 0, { cheapTradeCard: card }), 0)[card],
      ),
    ).toEqual(HAND_CARDS.map(() => CHEAP_TRADE_RATE));
    const ended = act(cheap, 0, { type: 'end-turn' });
    expect(ended.cities?.seats[0]?.cheapTradeCard).toBeNull();
  });
});
