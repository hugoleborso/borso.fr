import { describe, expect, it } from 'vitest';
import { startSeven } from '../rules/blocker.core';
import { makeMainPhase, withBuilding, withHand } from '../rules/game-fixture.test-utils';
import { countVictoryPoints } from '../rules/victory.core';
import { makeCitiesMain, withCities, withCitiesSeat } from './cities-fixture.test-utils';
import {
  countCitiesPoints,
  countMerchantPoints,
  countWallBonus,
  countWalls,
} from './city-points.core';

function makeWalledTable() {
  const built = withBuilding(
    withBuilding(withBuilding(makeCitiesMain(), 0, 1, 'city'), 0, 7, 'city'),
    1,
    30,
    'city',
  );
  return withCities(built, { cityWalls: [1, 30] });
}

// @FollowsBlueprint test-pure-unit
describe('countWalls', () => {
  it('counts the walls around the seat own cities only', () => {
    const walled = makeWalledTable();
    expect([countWalls(walled, 0), countWalls(walled, 1), countWalls(walled, 2)]).toEqual([
      1, 1, 0,
    ]);
    expect(countWalls(makeMainPhase(), 0)).toBe(0);
  });
});

describe('countWallBonus', () => {
  it('raises the hand limit on a 7 by two cards per wall', () => {
    const walled = makeWalledTable();
    expect(countWallBonus(withCities(walled, { cityWalls: [1, 7] }), 0)).toBe(4);
    const nine = withHand(walled, 0, { wood: 9 });
    expect(startSeven(nine, 0).pending).toEqual([
      { kind: 'move-blocker', seat: 0, blockers: ['blocker'] },
    ]);
    expect(startSeven(withHand(walled, 0, { wood: 10 }), 0).pending).toEqual([
      { kind: 'discard', seat: 0, count: 5, cause: 'seven' },
    ]);
  });
});

describe('countMerchantPoints', () => {
  it('gives one point to the holder of the merchant alone', () => {
    const held = withCities(makeCitiesMain(), { merchant: { tile: 6, seat: 1 } });
    expect([countMerchantPoints(held, 0), countMerchantPoints(held, 1)]).toEqual([0, 1]);
    expect([countCitiesPoints(held, 0), countCitiesPoints(held, 1)]).toEqual([0, 1]);
    expect(countMerchantPoints(withCities(held, { merchant: null }), 0)).toBe(0);
    expect(countMerchantPoints(makeMainPhase(), 0)).toBe(0);
  });
});

describe('countCitiesPoints', () => {
  it('adds two points per metropolis, the progress points and the defender points', () => {
    const scored = withCitiesSeat(
      withCities(makeWalledTable(), {
        metropolises: [
          { track: 'science', vertex: 1, seat: 0 },
          { track: 'politics', vertex: 7, seat: 0 },
          { track: 'trade', vertex: 30, seat: 1 },
        ],
      }),
      0,
      { progressVictoryPoints: 1, defenderOfTheRealmPoints: 2 },
    );
    expect([countCitiesPoints(scored, 0), countCitiesPoints(scored, 1)]).toEqual([7, 2]);
    expect(countVictoryPoints(scored, 0)).toBe(11);
    expect(countCitiesPoints(makeMainPhase(), 0)).toBe(0);
  });
});

describe('the merchant point', () => {
  it('gives one point to the seat holding the merchant, and none to the others', () => {
    const trading = withCities(makeCitiesMain(), { merchant: { tile: 6, seat: 2 } });
    expect([0, 1, 2, 3].map((seat) => countCitiesPoints(trading, seat))).toEqual([0, 0, 1, 0]);
  });
});
