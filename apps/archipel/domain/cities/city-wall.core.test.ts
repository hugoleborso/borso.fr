import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import { act, refusalOf, withBuilding, withHand } from '../rules/game-fixture.test-utils';
import { makeCitiesMain, withCities } from './cities-fixture.test-utils';

function makeBuilder(): GameState {
  const built = withBuilding(
    withBuilding(withBuilding(makeCitiesMain(0), 0, 1, 'city'), 0, 7),
    1,
    30,
    'city',
  );
  return withHand(built, 0, { brick: 2 });
}

// @FollowsBlueprint test-pure-unit
describe('prepareBuildCityWall', () => {
  it('walls an own city for two brick', () => {
    const walled = act(makeBuilder(), 0, { type: 'build-city-wall', vertex: 1 });
    expect(walled.cities?.cityWalls).toEqual([1]);
    expect([walled.seats[0]?.hand, walled.bank.brick]).toEqual([{}, 21]);
  });

  it('refuses a spot that is not an own city, a walled city and a fourth wall', () => {
    const builder = makeBuilder();
    expect(refusalOf(builder, 0, { type: 'build-city-wall', vertex: 2 })).toBe('not-your-piece');
    expect(refusalOf(builder, 0, { type: 'build-city-wall', vertex: 30 })).toBe('not-your-piece');
    expect(refusalOf(builder, 0, { type: 'build-city-wall', vertex: 7 })).toBe('city-required');
    const walled = withCities(builder, { cityWalls: [1] });
    expect(refusalOf(walled, 0, { type: 'build-city-wall', vertex: 1 })).toBe('spot-taken');
    const threeWalls = withCities(
      withBuilding(
        withBuilding(withBuilding(builder, 0, 40, 'city'), 0, 44, 'city'),
        0,
        48,
        'city',
      ),
      { cityWalls: [40, 44, 48] },
    );
    expect(refusalOf(threeWalls, 0, { type: 'build-city-wall', vertex: 1 })).toBe(
      'wall-limit-reached',
    );
    const twoWalls = withCities(threeWalls, { cityWalls: [40, 44] });
    expect(refusalOf(twoWalls, 0, { type: 'build-city-wall', vertex: 1 })).toBeNull();
  });

  it('refuses without two brick and outside the seat own building turn', () => {
    const builder = makeBuilder();
    expect(
      refusalOf(withHand(builder, 0, { brick: 1 }), 0, { type: 'build-city-wall', vertex: 1 }),
    ).toBe('insufficient-resources');
    expect(refusalOf(builder, 1, { type: 'build-city-wall', vertex: 30 })).toBe('not-your-turn');
  });
});
