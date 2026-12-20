import { describe, expect, it } from 'vitest';
import { makeLobby, withBuilding } from './game-fixture.test-utils';
import { computeTradeRates } from './trade-rate.core';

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
    });
  });

  it('trades three for one at a generic port', () => {
    expect(computeTradeRates(withBuilding(makeLobby(), 0, GENERIC_PORT_CORNER), 0)).toEqual({
      wood: 3,
      brick: 3,
      wheat: 3,
      wool: 3,
      ore: 3,
    });
  });

  it('trades two for one in the resource of a resource port, with a city too', () => {
    const ports = withBuilding(
      withBuilding(makeLobby(), 0, WOOD_PORT_CORNER),
      0,
      BRICK_PORT_CORNER,
      'city',
    );
    expect(computeTradeRates(ports, 0)).toEqual({ wood: 2, brick: 2, wheat: 4, wool: 4, ore: 4 });
    expect(computeTradeRates(withBuilding(ports, 0, GENERIC_PORT_CORNER), 0)).toEqual({
      wood: 2,
      brick: 2,
      wheat: 3,
      wool: 3,
      ore: 3,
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
    expect(computeTradeRates(ports, 2)).toEqual({ wood: 4, brick: 4, wheat: 2, wool: 2, ore: 2 });
  });
});
