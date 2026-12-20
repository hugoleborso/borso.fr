import { describe, expect, it } from 'vitest';
import { withBuilding } from '../rules/game-fixture.test-utils';
import { produceResources } from '../rules/production.core';
import { makeCitiesMain } from './cities-fixture.test-utils';
import { countProducedCards, readProducingTerrain } from './city-yield.core';

const BRICK_AND_TWO_WOOD_CORNER = 1;
const WOOL_AND_WOOD_CORNER = 7;
const ORE_CORNER = 2;

// @FollowsBlueprint test-pure-unit
describe('readProducingTerrain', () => {
  it('reads paper from forest, cloth from pasture, coin from mountains and a resource from its own terrain', () => {
    expect(
      (['paper', 'cloth', 'coin', 'wheat', 'brick'] as const).map((card) =>
        readProducingTerrain(card),
      ),
    ).toEqual(['wood', 'wool', 'ore', 'wheat', 'brick']);
  });
});

describe('countProducedCards', () => {
  it('splits a city on a commodity terrain into one resource and one commodity, only with the expansion', () => {
    const cities = { cities: makeCitiesMain().cities };
    const classic = { cities: null };
    expect([
      countProducedCards(cities, 'city', 'wood'),
      countProducedCards(cities, 'city', 'paper'),
      countProducedCards(cities, 'city', 'brick'),
      countProducedCards(cities, 'settlement', 'wood'),
      countProducedCards(cities, 'settlement', 'paper'),
      countProducedCards(classic, 'city', 'wood'),
      countProducedCards(classic, 'city', 'paper'),
      countProducedCards(classic, 'settlement', 'ore'),
    ]).toEqual([1, 1, 2, 1, 0, 2, 0, 1]);
  });
});

describe('produceResources with the city expansion', () => {
  it('gives a city its commodity beside its resource, and a settlement no commodity', () => {
    const built = withBuilding(
      withBuilding(
        withBuilding(makeCitiesMain(), 0, BRICK_AND_TWO_WOOD_CORNER, 'city'),
        1,
        WOOL_AND_WOOD_CORNER,
        'city',
      ),
      2,
      ORE_CORNER,
    );
    expect(produceResources(built, 10).seats.map((seat) => seat.hand)).toEqual([
      { wood: 1, paper: 1 },
      { wood: 1, paper: 1 },
      {},
      {},
    ]);
    expect(produceResources(built, 8).seats.map((seat) => seat.hand)).toEqual([
      { brick: 2 },
      { wool: 1, cloth: 1 },
      { brick: 1 },
      {},
    ]);
    expect(produceResources(built, 8).bank.cloth).toBe(11);
  });
});
