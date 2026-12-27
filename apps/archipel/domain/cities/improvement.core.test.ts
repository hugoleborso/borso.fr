import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import { act, refusalOf, withBuilding, withHand } from '../rules/game-fixture.test-utils';
import { makeCitiesMain, withCities, withImprovement } from './cities-fixture.test-utils';
import { computeImprovementCost, readImprovement } from './improvement.core';

function makeScholar(seat = 0): GameState {
  const built = withBuilding(withBuilding(makeCitiesMain(seat), 0, 1, 'city'), 1, 30, 'city');
  return withHand(withHand(built, 0, { paper: 9, coin: 9 }), 1, { paper: 9 });
}

// @FollowsBlueprint test-pure-unit
describe('computeImprovementCost', () => {
  it('asks for as many commodities as the level reached, less the discount', () => {
    expect([0, 1, 4].map((level) => computeImprovementCost(level))).toStrictEqual([1, 2, 5]);
    expect(computeImprovementCost(4, 1)).toBe(4);
  });
});

describe('prepareImproveCity', () => {
  it('buys the next level of a track for as many of its commodity as that level', () => {
    const first = act(makeScholar(), 0, { type: 'improve-city', track: 'science' });
    expect([readImprovement(first, 0, 'science'), first.seats[0]?.hand.paper]).toEqual([1, 8]);
    const third = act(withImprovement(first, 0, 'science', 2), 0, {
      type: 'improve-city',
      track: 'science',
    });
    expect([readImprovement(third, 0, 'science'), third.seats[0]?.hand.paper]).toEqual([3, 5]);
    expect(third.bank.paper).toBe(16);
    expect(third.cities?.metropolises).toEqual([]);
  });

  it('refuses a maxed track, a seat with no city and a seat short of the commodity', () => {
    const scholar = makeScholar();
    expect(
      refusalOf(withImprovement(scholar, 0, 'politics', 5), 0, {
        type: 'improve-city',
        track: 'politics',
      }),
    ).toBe('improvement-maxed');
    const noCity = { ...scholar, buildings: [] };
    expect(refusalOf(noCity, 0, { type: 'improve-city', track: 'science' })).toBe('city-required');
    const short = withImprovement(withHand(scholar, 0, { cloth: 2 }), 0, 'trade', 2);
    expect(refusalOf(short, 0, { type: 'improve-city', track: 'trade' })).toBe(
      'insufficient-resources',
    );
    expect(
      refusalOf(withHand(short, 0, { cloth: 3 }), 0, { type: 'improve-city', track: 'trade' }),
    ).toBeNull();
    expect(refusalOf(scholar, 1, { type: 'improve-city', track: 'science' })).toBe('not-your-turn');
  });

  it('gives the first seat to reach the fourth level a metropolis on a free city', () => {
    const scholar = withCities(
      withBuilding(withImprovement(makeScholar(), 0, 'science', 3), 0, 7, 'city'),
      {
        metropolises: [
          { track: 'politics', vertex: 1, seat: 0 },
          { track: 'trade', vertex: 30, seat: 1 },
        ],
      },
    );
    const crowned = act(scholar, 0, { type: 'improve-city', track: 'science' });
    expect(crowned.cities?.metropolises).toEqual([
      { track: 'politics', vertex: 1, seat: 0 },
      { track: 'trade', vertex: 30, seat: 1 },
      { track: 'science', vertex: 7, seat: 0 },
    ]);
  });

  it('gives no metropolis to a seat whose cities all hold one already', () => {
    const scholar = withCities(withImprovement(makeScholar(), 0, 'science', 3), {
      metropolises: [{ track: 'politics', vertex: 1, seat: 0 }],
    });
    const improved = act(scholar, 0, { type: 'improve-city', track: 'science' });
    expect(improved.cities?.metropolises).toEqual([{ track: 'politics', vertex: 1, seat: 0 }]);
  });

  it('keeps the metropolis with its holder until another seat climbs above it', () => {
    const held = withCities(withImprovement(makeScholar(1), 0, 'science', 4), {
      metropolises: [{ track: 'science', vertex: 1, seat: 0 }],
    });
    const level4 = act(withImprovement(held, 1, 'science', 3), 1, {
      type: 'improve-city',
      track: 'science',
    });
    expect(level4.cities?.metropolises).toEqual([{ track: 'science', vertex: 1, seat: 0 }]);
    const level5 = act(level4, 1, { type: 'improve-city', track: 'science' });
    expect(level5.cities?.metropolises).toEqual([{ track: 'science', vertex: 30, seat: 1 }]);
  });
});
