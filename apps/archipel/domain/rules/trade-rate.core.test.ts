import { describe, expect, it } from 'vitest';
import { withImprovement } from '../cities/cities-fixture.test-utils';
import { makeLobby, withBuilding } from './game-fixture.test-utils';
import { computeTradeRates, TRADE_HOUSE_LEVEL } from './trade-rate.core';

const GENERIC_PORT_CORNER = 0;
const WOOD_PORT_CORNER = 3;
const BRICK_PORT_CORNER = 16;

// @FollowsBlueprint test-pure-unit
describe('computeTradeRates', () => {
  it('trades four for one without a port', () => {
    expect(computeTradeRates(withBuilding(makeLobby(), 0, 30), 0)).toEqual({
      wood: 4,
      brick: 4,
      wheat: 4,
      wool: 4,
      ore: 4,
      paper: 4,
      cloth: 4,
      coin: 4,
    });
  });

  it('trades three for one at a generic port', () => {
    expect(computeTradeRates(withBuilding(makeLobby(), 0, GENERIC_PORT_CORNER), 0)).toEqual({
      wood: 3,
      brick: 3,
      wheat: 3,
      wool: 3,
      ore: 3,
      paper: 3,
      cloth: 3,
      coin: 3,
    });
  });

  it('trades two for one in the resource of a resource port, with a city too', () => {
    const ports = withBuilding(
      withBuilding(makeLobby(), 0, WOOD_PORT_CORNER),
      0,
      BRICK_PORT_CORNER,
      'city',
    );
    expect(computeTradeRates(ports, 0)).toMatchObject({
      wood: 2,
      brick: 2,
      wheat: 4,
      wool: 4,
      ore: 4,
      paper: 4,
    });
    expect(computeTradeRates(withBuilding(ports, 0, GENERIC_PORT_CORNER), 0)).toMatchObject({
      wood: 2,
      brick: 2,
      wheat: 3,
      wool: 3,
      ore: 3,
      paper: 3,
    });
  });

  it('ignores the ports of other seats', () => {
    expect(computeTradeRates(withBuilding(makeLobby(), 1, WOOD_PORT_CORNER), 0).wood).toBe(4);
  });

  it('reads each resource port for its own resource', () => {
    const ports = [50, 11, 23].reduce(
      (placed, vertex) => withBuilding(placed, 2, vertex),
      makeLobby(),
    );
    expect(computeTradeRates(ports, 2)).toMatchObject({
      wood: 4,
      brick: 4,
      wheat: 2,
      wool: 2,
      ore: 2,
    });
  });

  it('trades commodities two for one from the third trade level, and at the base rate below it', () => {
    const cities = withBuilding(makeLobby({ expansions: ['cities'] }), 0, GENERIC_PORT_CORNER);
    const below = withImprovement(cities, 0, 'trade', TRADE_HOUSE_LEVEL - 1);
    const house = withImprovement(cities, 0, 'trade', TRADE_HOUSE_LEVEL);
    expect([
      computeTradeRates(below, 0),
      computeTradeRates(house, 0),
      computeTradeRates(house, 1),
    ]).toEqual([
      { wood: 3, brick: 3, wheat: 3, wool: 3, ore: 3, paper: 3, cloth: 3, coin: 3 },
      { wood: 3, brick: 3, wheat: 3, wool: 3, ore: 3, paper: 2, cloth: 2, coin: 2 },
      { wood: 4, brick: 4, wheat: 4, wool: 4, ore: 4, paper: 4, cloth: 4, coin: 4 },
    ]);
  });
});
